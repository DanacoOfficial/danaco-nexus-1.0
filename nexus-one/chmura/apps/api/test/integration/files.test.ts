import { GetObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { eq } from 'drizzle-orm';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../../src/database/db';
import { fileVersions, shares } from '../../src/database/schema';
import { runMaintenance } from '../../src/maintenance';
import { NodesService } from '../../src/files/nodes.service';
import { ScanService } from '../../src/scan/scan.service';
import { UploadsService } from '../../src/uploads/uploads.service';
import { BUCKET, S3_KEY, S3_SECRET } from '../support/global-setup';
import { CloudClient, startApp, type TestApp } from '../support/app';
import { inject } from 'vitest';

let t: TestApp;
// EICAR anti-malware test file (not malware; every scanner detects it by design).
const EICAR = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => t.close());

async function user(plan = 'free') {
  const accountId = randomUUID();
  const client = new CloudClient(t.app, await t.token({ sub: accountId, plan }));
  return { accountId, client };
}

const scanned = () => t.app.get(ScanService).settled();
const db = () => t.app.get<Database>(DATABASE);
const s3 = () =>
  new S3Client({
    endpoint: inject('s3Endpoint'),
    region: 'eu-central-1',
    forcePathStyle: true,
    credentials: { accessKeyId: S3_KEY, secretAccessKey: S3_SECRET },
  });

async function objectBytes(key: string): Promise<Buffer> {
  const result = await s3().send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  return Buffer.from(await result.Body!.transformToByteArray());
}

describe('uploads and downloads', () => {
  it('stores an uploaded file encrypted, scans it and serves it back', async () => {
    const { client } = await user();
    const content = Buffer.from('Nexus Cloud keeps this sentence secret-marker-7731.');
    const upload = await client.upload(content, { filename: 'note.txt', filetype: 'text/plain' });
    expect(upload.status).toBe(204);
    await scanned();
    const node = await client.request('GET', `/v1/nodes/${upload.nodeId}`);
    expect(node.json).toMatchObject({
      name: 'note.txt',
      size: content.length,
      kind: 'file',
      scanStatus: 'clean',
      mimeType: 'text/plain',
    });
    expect(node.json.path.at(-1)).toMatchObject({ name: 'note.txt' });

    const download = await client.request('GET', `/v1/files/${upload.nodeId}/content`);
    expect(download.status).toBe(200);
    expect(download.raw.equals(content)).toBe(true);
    expect(download.headers['content-disposition']).toBe(
      `attachment; filename="note.txt"; filename*=UTF-8''note.txt`,
    );
    expect(download.headers['content-security-policy']).toContain('sandbox');
    expect(download.headers['content-type']).toBe('application/octet-stream');
    const inline = await client.request(
      'GET',
      `/v1/files/${upload.nodeId}/content?disposition=inline`,
    );
    expect(inline.headers['content-type']).toBe('text/plain');

    const [version] = await db()
      .select()
      .from(fileVersions)
      .where(eq(fileVersions.nodeId, upload.nodeId!));
    expect(version!.sha256!.equals(createHash('sha256').update(content).digest())).toBe(true);
    const stored = await objectBytes(version!.objectKey);
    expect(stored.length).toBe(content.length + 16);
    expect(stored.toString('latin1')).not.toContain('secret-marker-7731');
  });

  it('resumes chunked uploads across S3 part boundaries and serves byte ranges', async () => {
    const { client } = await user();
    const content = randomBytes(12 * 1024 * 1024 + 12345);
    const encoded = `filename ${Buffer.from('video.bin').toString('base64')}`;
    const created = await client.request('POST', '/v1/uploads', undefined, {
      'tus-resumable': '1.0.0',
      'upload-length': String(content.length),
      'upload-metadata': encoded,
    });
    expect(created.status).toBe(201);
    expect(created.headers['upload-expires']).toBeTruthy();
    const location = new URL(String(created.headers.location)).pathname;
    const chunk = 3 * 1024 * 1024 + 7;
    let offset = 0;
    let nodeId: string | undefined;
    while (offset < content.length) {
      const piece = content.subarray(offset, offset + chunk);
      const head = await client.request('HEAD', location, undefined, { 'tus-resumable': '1.0.0' });
      expect(Number(head.headers['upload-offset'])).toBe(offset);
      const res = await client.request('PATCH', location, piece, {
        'tus-resumable': '1.0.0',
        'upload-offset': String(offset),
        'content-type': 'application/offset+octet-stream',
      });
      expect(res.status).toBe(204);
      offset += piece.length;
      nodeId = res.headers['nexus-node-id'] as string | undefined;
      if (offset === chunk) {
        const stale = await client.request('PATCH', location, piece, {
          'tus-resumable': '1.0.0',
          'upload-offset': '0',
          'content-type': 'application/offset+octet-stream',
        });
        expect(stale.json.code).toBe('offset_mismatch');
      }
    }
    await scanned();
    const full = await client.request('GET', `/v1/files/${nodeId}/content`);
    expect(full.raw.equals(content)).toBe(true);
    for (const [range, start, end] of [
      ['bytes=100-200', 100, 200],
      ['bytes=65530-65545', 65530, 65545],
      ['bytes=5242870-5242890', 5242870, 5242890],
      [`bytes=${content.length - 50}-`, content.length - 50, content.length - 1],
      ['bytes=-10', content.length - 10, content.length - 1],
    ] as const) {
      const partial = await client.request('GET', `/v1/files/${nodeId}/content`, undefined, {
        range,
      });
      expect(partial.status).toBe(206);
      expect(partial.headers['content-range']).toBe(`bytes ${start}-${end}/${content.length}`);
      expect(partial.raw.equals(content.subarray(start, end + 1))).toBe(true);
    }
    expect(
      (
        await client.request('GET', `/v1/files/${nodeId}/content`, undefined, {
          range: `bytes=${content.length}-`,
        })
      ).status,
    ).toBe(416);
    expect(
      (await client.request('GET', `/v1/files/${nodeId}/content`, undefined, { range: 'bytes=-0' }))
        .status,
    ).toBe(416);
    expect(
      (
        await client.request('GET', `/v1/files/${nodeId}/content`, undefined, {
          range: 'items=1-2',
        })
      ).status,
    ).toBe(200);
  });

  it('downloads through short-lived signed links', async () => {
    const { client } = await user();
    const upload = await client.upload(Buffer.from('linked'), { filename: 'l.txt' });
    await scanned();
    const link = await client.request('POST', `/v1/files/${upload.nodeId}/link`);
    expect(link.status).toBe(200);
    const url = new URL(link.json.url);
    expect(url.origin).toBe('https://cloud.nexus.test');
    const ok = await t.app.inject({ method: 'GET', url: url.pathname + url.search });
    expect(ok.body).toBe('linked');
    expect(ok.headers['content-disposition']).toMatch(/^attachment/);
    const tampered = new URLSearchParams(url.search);
    tampered.set('expires', String(Number(tampered.get('expires')) + 1000));
    expect(
      (await t.app.inject({ method: 'GET', url: `${url.pathname}?${tampered}` })).json().code,
    ).toBe('link_invalid');
    tampered.set('expires', '1');
    expect(
      (await t.app.inject({ method: 'GET', url: `${url.pathname}?${tampered}` })).json().code,
    ).toBe('link_expired');
    expect((await t.app.inject({ method: 'GET', url: url.pathname })).json().code).toBe(
      'link_expired',
    );
    const other = await client.request(
      'POST',
      `/v1/files/${upload.nodeId}/link?versionId=${randomUUID()}`,
    );
    const missing = new URL(other.json.url);
    expect(
      (await t.app.inject({ method: 'GET', url: missing.pathname + missing.search })).statusCode,
    ).toBe(404);
    const root = (await client.request('GET', '/v1/nodes/root')).json.id;
    expect((await client.request('POST', `/v1/files/${root}/link`)).json.code).toBe('not_a_file');
  });

  it('blocks malware found by ClamAV and files still being scanned', async () => {
    const { client } = await user();
    const upload = await client.upload(Buffer.from(EICAR), { filename: 'eicar.com' });
    const early = await client.request('GET', `/v1/files/${upload.nodeId}/content`);
    expect([409, 403]).toContain(early.status);
    await scanned();
    const blocked = await client.request('GET', `/v1/files/${upload.nodeId}/content`);
    expect(blocked.json).toMatchObject({ status: 403, code: 'file_infected' });
    expect((await client.request('GET', `/v1/nodes/${upload.nodeId}`)).json.scanStatus).toBe(
      'infected',
    );
  });

  it('creates versions for repeated uploads, keeps the plan limit and restores older ones', async () => {
    const { client } = await user();
    const first = await client.upload(Buffer.from('v1'), { filename: 'Report.txt' });
    const second = await client.upload(Buffer.from('v2 changed'), { filename: 'report.TXT' });
    expect(second.nodeId).toBe(first.nodeId);
    await scanned();
    const versions = await client.request('GET', `/v1/files/${first.nodeId}/versions`);
    expect(
      versions.json.items.map((v: { versionNo: number; current: boolean }) => [
        v.versionNo,
        v.current,
      ]),
    ).toEqual([
      [2, true],
      [1, false],
    ]);
    const v1 = versions.json.items[1].id;
    expect(
      (
        await client.request('GET', `/v1/files/${first.nodeId}/content?versionId=${v1}`)
      ).raw.toString(),
    ).toBe('v1');
    const restored = await client.request(
      'POST',
      `/v1/files/${first.nodeId}/versions/${v1}/restore`,
    );
    expect(restored.json).toMatchObject({ size: 2 });
    expect((await client.request('GET', `/v1/files/${first.nodeId}/content`)).raw.toString()).toBe(
      'v1',
    );
    expect(
      (await client.request('POST', `/v1/files/${first.nodeId}/versions/${randomUUID()}/restore`))
        .status,
    ).toBe(404);

    const explicit = await client.upload(Buffer.from('v3'), {
      filename: 'ignored.txt',
      nodeId: first.nodeId!,
    });
    expect(explicit.nodeId).toBe(first.nodeId);
    for (let i = 4; i <= 12; i += 1)
      await client.upload(Buffer.from(`v${i}`), { filename: 'report.txt' });
    await scanned();
    const kept = await client.request('GET', `/v1/files/${first.nodeId}/versions`);
    expect(kept.json.items).toHaveLength(10);
    expect(kept.json.items[0].versionNo).toBe(12);
    const folder = await client.request('POST', '/v1/folders', {
      parentId: (await client.request('GET', '/v1/nodes/root')).json.id,
      name: 'report (folder)',
    });
    expect((await client.request('GET', `/v1/files/${folder.json.id}/versions`)).json.code).toBe(
      'not_a_file',
    );
    expect((await client.request('GET', `/v1/files/${folder.json.id}/content`)).json.code).toBe(
      'not_a_file',
    );
  });

  it('uploads empty files and gives a folder-name clash a new name', async () => {
    const { client } = await user();
    const root = (await client.request('GET', '/v1/nodes/root')).json.id;
    await client.request('POST', '/v1/folders', { parentId: root, name: 'Photos' });
    const empty = await client.upload(Buffer.alloc(0), { filename: 'Photos' });
    expect(empty.status).toBe(204);
    const children = await client.request('GET', `/v1/nodes/${root}/children`);
    expect(
      children.json.items.map((n: { name: string; kind: string }) => `${n.kind}:${n.name}`),
    ).toEqual(['folder:Photos', 'file:Photos (1)']);
    await scanned();
    const file = children.json.items[1];
    const download = await client.request('GET', `/v1/files/${file.id}/content`);
    expect(download.status).toBe(200);
    expect(download.raw.length).toBe(0);
  });
});

describe('folders and trash', () => {
  it('organises folders and restores or purges the trash', async () => {
    const { client } = await user();
    const root = (await client.request('GET', '/v1/nodes/root')).json.id;
    const docs = (await client.request('POST', '/v1/folders', { parentId: root, name: 'Docs' }))
      .json;
    expect(
      (await client.request('POST', '/v1/folders', { parentId: root, name: 'docs' })).json.code,
    ).toBe('name_taken');
    expect(
      (await client.request('POST', '/v1/folders', { parentId: root, name: '../x' })).status,
    ).toBe(422);
    const inner = (
      await client.request('POST', '/v1/folders', { parentId: docs.id, name: 'Inner' })
    ).json;
    const file = await client.upload(Buffer.from('hello'), {
      filename: 'a.txt',
      parentId: inner.id,
    });
    await scanned();

    expect(
      (await client.request('PATCH', `/v1/nodes/${docs.id}`, { parentId: inner.id })).json.code,
    ).toBe('invalid_move');
    expect((await client.request('PATCH', `/v1/nodes/${root}`, { name: 'x' })).json.code).toBe(
      'root_immutable',
    );
    expect((await client.request('PATCH', `/v1/nodes/${inner.id}`, {})).status).toBe(422);
    const moved = await client.request('PATCH', `/v1/nodes/${inner.id}`, {
      parentId: root,
      name: 'Moved',
    });
    expect(moved.json).toMatchObject({ parentId: root, name: 'Moved' });
    expect(
      (await client.request('PATCH', `/v1/nodes/${docs.id}`, { name: 'moved' })).json.code,
    ).toBe('name_taken');
    expect((await client.request('GET', `/v1/nodes/${file.nodeId}/children`)).json.code).toBe(
      'not_a_folder',
    );

    const usageBefore = (await client.request('GET', '/v1/usage')).json;
    expect(usageBefore).toMatchObject({ plan: 'free', bytesUsed: 5, bytesReserved: 0 });
    expect((await client.request('DELETE', `/v1/nodes/${inner.id}`)).status).toBe(204);
    expect((await client.request('DELETE', `/v1/nodes/${root}`)).json.code).toBe('root_immutable');
    expect((await client.request('GET', `/v1/nodes/${file.nodeId}`)).status).toBe(404);
    const trash = await client.request('GET', '/v1/trash');
    expect(trash.json.items.map((n: { name: string }) => n.name)).toEqual(['Moved']);
    expect((await client.request('POST', `/v1/trash/${file.nodeId}/restore`)).json.code).toBe(
      'not_trash_root',
    );

    // A new "Moved" folder takes the name; the restored one becomes "Moved (1)".
    await client.request('POST', '/v1/folders', { parentId: root, name: 'Moved' });
    const restored = await client.request('POST', `/v1/trash/${inner.id}/restore`);
    expect(restored.json).toMatchObject({ name: 'Moved (1)', trashedAt: null });
    expect((await client.request('GET', `/v1/files/${file.nodeId}/content`)).raw.toString()).toBe(
      'hello',
    );

    await client.request('DELETE', `/v1/nodes/${inner.id}`);
    expect((await client.request('DELETE', `/v1/trash/${inner.id}`)).status).toBe(204);
    expect((await client.request('GET', '/v1/usage')).json.bytesUsed).toBe(0);
    const another = await client.upload(Buffer.from('x'), { filename: 'b.txt' });
    await client.request('DELETE', `/v1/nodes/${another.nodeId}`);
    expect((await client.request('DELETE', '/v1/trash')).json).toEqual({ purged: 1 });
    expect((await client.request('DELETE', `/v1/trash/${randomUUID()}`)).status).toBe(404);
  });

  it('restores into the root when the original folder is gone, renaming files like the OS', async () => {
    const { client } = await user();
    const root = (await client.request('GET', '/v1/nodes/root')).json.id;
    const box = (await client.request('POST', '/v1/folders', { parentId: root, name: 'Box' })).json;
    const file = await client.upload(Buffer.from('1'), { filename: 'photo.jpg', parentId: box.id });
    await client.upload(Buffer.from('2'), { filename: 'photo.jpg' });
    await client.request('DELETE', `/v1/nodes/${file.nodeId}`);
    await client.request('DELETE', `/v1/nodes/${box.id}`);
    const restored = await client.request('POST', `/v1/trash/${file.nodeId}/restore`);
    expect(restored.json).toMatchObject({ parentId: root, name: 'photo (1).jpg' });
    await scanned();
  });
});

describe('quota', () => {
  it('reserves upload lengths against the plan and releases aborted uploads', async () => {
    const { client } = await user('free');
    const create = (length: number) =>
      client.request('POST', '/v1/uploads', undefined, {
        'tus-resumable': '1.0.0',
        'upload-length': String(length),
        'upload-metadata': `filename ${Buffer.from('big.bin').toString('base64')}`,
      });
    expect((await create(3 * 1024 ** 3)).json.code).toBe('file_too_large');
    const a = await create(2 * 1024 ** 3);
    const b = await create(2 * 1024 ** 3);
    const c = await create(2 * 1024 ** 3);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(c.json).toMatchObject({ code: 'quota_exceeded', status: 413 });
    expect((await client.request('GET', '/v1/usage')).json.bytesReserved).toBe(4 * 1024 ** 3);
    const aborted = await client.request(
      'DELETE',
      new URL(String(a.headers.location)).pathname,
      undefined,
      { 'tus-resumable': '1.0.0' },
    );
    expect(aborted.status).toBe(204);
    expect((await client.request('GET', '/v1/usage')).json.bytesReserved).toBe(2 * 1024 ** 3);
    expect(
      (
        await client.request('HEAD', new URL(String(a.headers.location)).pathname, undefined, {
          'tus-resumable': '1.0.0',
        })
      ).status,
    ).toBe(404);

    // Expired uploads are aborted by the maintenance job and release their reservation.
    const uploads = t.app.get(UploadsService);
    expect(await uploads.expire(new Date(Date.now() + 25 * 60 * 60 * 1000))).toBeGreaterThanOrEqual(
      1,
    );
    expect((await client.request('GET', '/v1/usage')).json.bytesReserved).toBe(0);
  });

  it('enforces the tus protocol', async () => {
    const { client } = await user();
    expect(
      (await client.request('POST', '/v1/uploads', undefined, { 'upload-length': '1' })).status,
    ).toBe(412);
    expect(
      (
        await client.request('POST', '/v1/uploads', undefined, {
          'tus-resumable': '1.0.0',
          'upload-length': 'abc',
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await client.request('POST', '/v1/uploads', undefined, {
          'tus-resumable': '1.0.0',
          'upload-length': '1',
        })
      ).json.code,
    ).toBe('invalid_metadata');
    const created = await client.request('POST', '/v1/uploads', undefined, {
      'tus-resumable': '1.0.0',
      'upload-length': '4',
      'upload-metadata': `filename ${Buffer.from('a.txt').toString('base64')},flag`,
    });
    const location = new URL(String(created.headers.location)).pathname;
    expect(
      (
        await client.request('PATCH', location, Buffer.from('ab'), {
          'tus-resumable': '1.0.0',
          'upload-offset': '0',
          'content-type': 'text/plain',
        })
      ).status,
    ).toBe(415);
    // An empty PATCH is a valid no-op: the offset stays where it was.
    const empty = await client.request('PATCH', location, undefined, {
      'tus-resumable': '1.0.0',
      'upload-offset': '0',
      'content-type': 'application/offset+octet-stream',
    });
    expect(empty.status).toBe(204);
    expect(empty.headers['upload-offset']).toBe('0');
    expect(
      (
        await client.request('PATCH', location, Buffer.from('abcdef'), {
          'tus-resumable': '1.0.0',
          'upload-offset': '0',
          'content-type': 'application/offset+octet-stream',
        })
      ).status,
    ).toBe(413);
    expect(created.headers['tus-extension']).toBe('creation,termination,expiration');
    expect(created.headers['tus-max-size']).toBe(String(64 * 1024 * 1024));
    expect(
      (
        await client.request('POST', '/v1/uploads', undefined, {
          'tus-resumable': '1.0.0',
          'upload-length': '1',
          'upload-metadata': `filename ${Buffer.from('a').toString('base64')},parentId ${Buffer.from(randomUUID()).toString('base64')}`,
        })
      ).status,
    ).toBe(404);
    const backupWithoutNames = await client.request('POST', '/v1/uploads', undefined, {
      'tus-resumable': '1.0.0',
      'upload-length': '1',
      'upload-metadata': `kind ${Buffer.from('backup').toString('base64')}`,
    });
    expect(backupWithoutNames.json.code).toBe('invalid_metadata');
  });
});

describe('sharing', () => {
  it('shares a file with a password and expiry, and revokes links', async () => {
    const { client } = await user();
    const file = await client.upload(Buffer.from('shared content'), {
      filename: 'Quarterly €.pdf',
      filetype: 'application/pdf',
    });
    await scanned();
    const created = await client.request('POST', `/v1/nodes/${file.nodeId}/shares`, {
      permission: 'download',
      password: 'open sesame 42',
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(created.status).toBe(201);
    expect(created.json.url).toBe(`https://my.nexus.test/cloud/s/${created.json.token}`);
    const token = created.json.token as string;
    const anonymous = new CloudClient(t.app, 'none');
    const described = await t.app.inject({ method: 'GET', url: `/v1/public/shares/${token}` });
    expect(described.json()).toMatchObject({
      permission: 'download',
      passwordProtected: true,
      node: { name: 'Quarterly €.pdf', kind: 'file' },
    });
    const url = `/v1/public/shares/${token}/files/${file.nodeId}/content`;
    expect((await t.app.inject({ method: 'GET', url })).json().code).toBe('share_locked');
    expect(
      (
        await t.app.inject({
          method: 'POST',
          url: `/v1/public/shares/${token}/unlock`,
          payload: { password: 'wrong' },
        })
      ).json().code,
    ).toBe('share_password_invalid');
    const unlocked = (
      await t.app.inject({
        method: 'POST',
        url: `/v1/public/shares/${token}/unlock`,
        payload: { password: 'open sesame 42' },
      })
    ).json();
    const content = await t.app.inject({
      method: 'GET',
      url: `${url}?grant=${encodeURIComponent(unlocked.grant)}`,
    });
    expect(content.body).toBe('shared content');
    expect(content.headers['content-disposition']).toContain(
      "filename*=UTF-8''Quarterly%20%E2%82%AC.pdf",
    );
    expect(
      (
        await t.app.inject({
          method: 'GET',
          url: `${url}?grant=${encodeURIComponent(unlocked.grant)}x`,
        })
      ).statusCode,
    ).toBe(401);
    expect((await t.app.inject({ method: 'GET', url: `${url}?grant=1.abc` })).statusCode).toBe(401);
    expect(anonymous.token).toBe('none');

    const list = await client.request('GET', `/v1/nodes/${file.nodeId}/shares`);
    expect(list.json.items).toHaveLength(1);
    expect(list.json.items[0]).not.toHaveProperty('token');
    expect((await client.request('DELETE', `/v1/shares/${created.json.id}`)).status).toBe(204);
    expect((await client.request('DELETE', `/v1/shares/${created.json.id}`)).status).toBe(404);
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/public/shares/${token}` })).statusCode,
    ).toBe(404);

    const past = await client.request('POST', `/v1/nodes/${file.nodeId}/shares`, {
      permission: 'view',
      expiresAt: '2020-01-01T00:00:00.000Z',
    });
    expect(past.json.code).toBe('invalid_expiry');
    const expiring = await client.request('POST', `/v1/nodes/${file.nodeId}/shares`, {
      permission: 'view',
    });
    const view = await t.app.inject({
      method: 'GET',
      url: `/v1/public/shares/${expiring.json.token}/files/${file.nodeId}/content`,
    });
    expect(view.headers['content-disposition']).toMatch(/^inline;/);
    expect(view.headers['content-type']).toBe('application/pdf');
    await db()
      .update(shares)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(shares.id, expiring.json.id));
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/public/shares/${expiring.json.token}` }))
        .statusCode,
    ).toBe(404);
  });

  it('shares a folder: listing, files below it, nothing outside it', async () => {
    const { client } = await user();
    const root = (await client.request('GET', '/v1/nodes/root')).json.id;
    const album = (await client.request('POST', '/v1/folders', { parentId: root, name: 'Album' }))
      .json;
    const sub = (await client.request('POST', '/v1/folders', { parentId: album.id, name: 'Day 1' }))
      .json;
    const inside = await client.upload(Buffer.from('inside'), {
      filename: 'in.txt',
      parentId: sub.id,
    });
    const outside = await client.upload(Buffer.from('outside'), { filename: 'out.txt' });
    await scanned();
    const share = (
      await client.request('POST', `/v1/nodes/${album.id}/shares`, { permission: 'download' })
    ).json;
    const base = `/v1/public/shares/${share.token}`;
    expect(
      (await t.app.inject({ method: 'GET', url: `${base}/items` }))
        .json()
        .items.map((n: { name: string }) => n.name),
    ).toEqual(['Day 1']);
    expect(
      (await t.app.inject({ method: 'GET', url: `${base}/items?folderId=${sub.id}` }))
        .json()
        .items.map((n: { name: string }) => n.name),
    ).toEqual(['in.txt']);
    expect(
      (await t.app.inject({ method: 'GET', url: `${base}/items?folderId=${root}` })).statusCode,
    ).toBe(404);
    expect(
      (await t.app.inject({ method: 'GET', url: `${base}/files/${inside.nodeId}/content` })).body,
    ).toBe('inside');
    expect(
      (await t.app.inject({ method: 'GET', url: `${base}/files/${outside.nodeId}/content` }))
        .statusCode,
    ).toBe(404);
    expect(
      (await t.app.inject({ method: 'GET', url: `${base}/files/${sub.id}/content` })).statusCode,
    ).toBe(404);
    const fileShare = (
      await client.request('POST', `/v1/nodes/${inside.nodeId}/shares`, { permission: 'view' })
    ).json;
    expect(
      (
        await t.app.inject({ method: 'GET', url: `/v1/public/shares/${fileShare.token}/items` })
      ).json().code,
    ).toBe('not_a_folder');
    // Trashing the shared folder closes the link.
    await client.request('DELETE', `/v1/nodes/${album.id}`);
    expect((await t.app.inject({ method: 'GET', url: base })).statusCode).toBe(404);
  });

  it('lets an edit link replace the shared file with a new version', async () => {
    const { client } = await user();
    const file = await client.upload(Buffer.from('draft'), {
      filename: 'Notes.txt',
      filetype: 'text/plain',
    });
    const root = (await client.request('GET', '/v1/nodes/root')).json.id;
    const folder = (await client.request('POST', '/v1/folders', { parentId: root, name: 'Team' }))
      .json;
    await scanned();
    expect(
      (await client.request('POST', `/v1/nodes/${folder.id}/shares`, { permission: 'edit' })).json
        .code,
    ).toBe('not_a_file');
    const edit = (
      await client.request('POST', `/v1/nodes/${file.nodeId}/shares`, {
        permission: 'edit',
        password: 'shared secret 7',
      })
    ).json;
    const url = `/v1/public/shares/${edit.token}/files/${file.nodeId}/content`;
    const put = (body: string, headers: Record<string, string> = {}) =>
      t.app.inject({
        method: 'PUT',
        url,
        payload: Buffer.from(body),
        headers: { 'content-type': 'application/octet-stream', ...headers },
      });
    expect((await put('locked')).json().code).toBe('share_locked');
    const { grant } = (
      await t.app.inject({
        method: 'POST',
        url: `/v1/public/shares/${edit.token}/unlock`,
        payload: { password: 'shared secret 7' },
      })
    ).json();
    expect(
      (await put('bad type', { 'x-share-grant': grant, 'content-type': 'text/plain' })).statusCode,
    ).toBe(415);
    expect((await put('final text', { 'x-share-grant': grant })).statusCode).toBe(204);
    const versions = await client.request('GET', `/v1/files/${file.nodeId}/versions`);
    expect(versions.json.items.map((v: { versionNo: number }) => v.versionNo)).toEqual([2, 1]);
    const node = (await client.request('GET', `/v1/nodes/${file.nodeId}`)).json;
    expect(node).toMatchObject({ name: 'Notes.txt', size: 10, mimeType: 'text/plain' });
    // Empty content is a valid edit too.
    expect((await put('', { 'x-share-grant': grant })).statusCode).toBe(204);

    const view = (
      await client.request('POST', `/v1/nodes/${file.nodeId}/shares`, { permission: 'view' })
    ).json;
    const readOnly = await t.app.inject({
      method: 'PUT',
      url: `/v1/public/shares/${view.token}/files/${file.nodeId}/content`,
      payload: Buffer.from('nope'),
      headers: { 'content-type': 'application/octet-stream' },
    });
    expect(readOnly.json().code).toBe('share_read_only');
  });
});

describe('profile backups', () => {
  it('keeps the newest five backups per device and profile', async () => {
    const { client } = await user();
    const ids: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const upload = await client.upload(Buffer.from(`backup ${i}`), {
        kind: 'backup',
        deviceName: 'Laptop',
        profileName: 'Work',
      });
      ids.push(upload.backupId!);
    }
    await client.upload(Buffer.from('other'), {
      kind: 'backup',
      deviceName: 'Phone',
      profileName: 'Work',
    });
    const list = await client.request('GET', '/v1/backups');
    expect(
      list.json.items.filter((b: { deviceName: string }) => b.deviceName === 'Laptop'),
    ).toHaveLength(5);
    expect(list.json.items.map((b: { id: string }) => b.id)).not.toContain(ids[0]);
    const content = await client.request('GET', `/v1/backups/${ids[5]}/content`);
    expect(content.raw.toString()).toBe('backup 5');
    expect(content.headers['content-disposition']).toContain('.nexusbackup');
    expect((await client.request('DELETE', `/v1/backups/${ids[5]}`)).status).toBe(204);
    expect((await client.request('GET', `/v1/backups/${ids[5]}/content`)).status).toBe(404);
    expect((await client.request('GET', '/v1/usage')).json.bytesUsed).toBe(4 * 8 + 5);
  });
});

describe('internal API and account deletion', () => {
  it('stores avatars for Nexus Account and erases a deleted account', async () => {
    const { client, accountId } = await user();
    const service = new CloudClient(
      t.app,
      await t.token({ sub: accountId, scope: 'internal', svc: 'account' }),
    );
    const image = randomBytes(2048);
    const put = await service.request('PUT', '/v1/internal/avatars', image, {
      'content-type': 'image/webp',
    });
    expect(put.status).toBe(200);
    const avatar = await t.app.inject({
      method: 'GET',
      url: `/v1/public/avatars/${accountId}?v=${put.json.fileId}`,
    });
    expect(avatar.rawPayload.equals(image)).toBe(true);
    expect(avatar.headers['cache-control']).toContain('immutable');
    const replaced = await service.request('PUT', '/v1/internal/avatars', randomBytes(10), {
      'content-type': 'image/png',
    });
    expect(replaced.json.fileId).not.toBe(put.json.fileId);
    expect(
      (
        await service.request('PUT', '/v1/internal/avatars', Buffer.from('x'), {
          'content-type': 'text/plain',
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await service.request('PUT', '/v1/internal/avatars', Buffer.alloc(2 * 1024 * 1024), {
          'content-type': 'image/png',
        })
      ).status,
    ).toBe(413);
    expect(
      (await client.request('PUT', '/v1/internal/avatars', image, { 'content-type': 'image/webp' }))
        .status,
    ).toBe(403);
    const userAsService = new CloudClient(
      t.app,
      await t.token({ sub: accountId, scope: 'internal' }),
    );
    expect((await userAsService.request('DELETE', '/v1/internal/avatars')).json.code).toBe(
      'service_token_required',
    );
    expect((await service.request('DELETE', '/v1/internal/avatars')).status).toBe(204);
    expect((await service.request('DELETE', '/v1/internal/avatars')).status).toBe(404);
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/public/avatars/${accountId}` })).statusCode,
    ).toBe(404);

    const root = (await client.request('GET', '/v1/nodes/root')).json.id;
    const folder = (await client.request('POST', '/v1/folders', { parentId: root, name: 'Keep' }))
      .json;
    const file = await client.upload(Buffer.from('bye'), {
      filename: 'bye.txt',
      parentId: folder.id,
    });
    await client.upload(Buffer.from('backup'), {
      kind: 'backup',
      deviceName: 'PC',
      profileName: 'Main',
    });
    await client.request('POST', `/v1/nodes/${file.nodeId}/shares`, { permission: 'view' });
    await service.request('PUT', '/v1/internal/avatars', image, { 'content-type': 'image/webp' });
    await client.request('POST', '/v1/uploads', undefined, {
      'tus-resumable': '1.0.0',
      'upload-length': '10',
      'upload-metadata': `filename ${Buffer.from('p').toString('base64')}`,
    });
    await scanned();

    const exported = await client.request('GET', '/v1/me/export');
    expect(exported.json).toMatchObject({
      format: 'nexus-cloud-export/1',
      usage: { bytesUsed: 9 },
    });
    expect(exported.json.files.map((f: { path: string }) => f.path).sort()).toEqual([
      '/Keep',
      '/Keep/bye.txt',
    ]);
    expect(
      exported.json.files.find((f: { path: string }) => f.path === '/Keep/bye.txt').versions,
    ).toHaveLength(1);
    expect(exported.json.shares).toHaveLength(1);
    expect(exported.json.backups).toHaveLength(1);

    expect(
      (await service.request('DELETE', `/v1/internal/accounts/${randomUUID()}`)).json.code,
    ).toBe('account_mismatch');
    expect((await service.request('DELETE', `/v1/internal/accounts/${accountId}`)).status).toBe(
      204,
    );
    const listing = await s3().send(
      new ListObjectsV2Command({ Bucket: BUCKET, Prefix: `accounts/${accountId}/` }),
    );
    expect(listing.KeyCount ?? 0).toBe(0);
    expect((await client.request('GET', '/v1/me/export')).json).toMatchObject({
      files: [],
      backups: [],
      shares: [],
    });
  });
});

describe('access control and operations', () => {
  it('rejects missing, foreign and wrong-audience tokens and isolates accounts', async () => {
    expect((await t.app.inject({ method: 'GET', url: '/v1/nodes/root' })).statusCode).toBe(401);
    const other = await startApp();
    const foreign = new CloudClient(t.app, await other.token());
    expect((await foreign.request('GET', '/v1/nodes/root')).status).toBe(401);
    await other.close();
    const noScope = new CloudClient(t.app, await t.token({ scope: 'nexus.account' }));
    expect((await noScope.request('GET', '/v1/nodes/root')).status).toBe(403);

    const a = await user();
    const b = await user();
    const file = await a.client.upload(Buffer.from('private'), { filename: 'mine.txt' });
    expect((await b.client.request('GET', `/v1/files/${file.nodeId}/content`)).status).toBe(404);
    expect((await b.client.request('DELETE', `/v1/nodes/${file.nodeId}`)).status).toBe(404);
    expect(
      (await b.client.request('POST', `/v1/nodes/${file.nodeId}/shares`, { permission: 'view' }))
        .status,
    ).toBe(404);
    await scanned();
  });

  it('handles edge cases of downloads, uploads, moves, avatars and scans', async () => {
    const { client, accountId } = await user();
    expect((await client.request('GET', '/v1/usage')).json).toMatchObject({
      bytesUsed: 0,
      bytesReserved: 0,
    });
    const root = (await client.request('GET', '/v1/nodes/root')).json.id;
    const box = (await client.request('POST', '/v1/folders', { parentId: root, name: 'Box' })).json;
    const file = await client.upload(Buffer.from('<b>raw</b>'), { filename: 'page.html' });
    await scanned();
    expect(
      (await client.request('GET', `/v1/files/${file.nodeId}/content?versionId=${randomUUID()}`))
        .status,
    ).toBe(404);
    const inline = await client.request(
      'GET',
      `/v1/files/${file.nodeId}/content?disposition=inline`,
    );
    expect(inline.headers['content-type']).toBe('application/octet-stream');
    const moved = await client.request('PATCH', `/v1/nodes/${file.nodeId}`, { parentId: box.id });
    expect(moved.json).toMatchObject({ parentId: box.id, name: 'page.html' });
    await client.request('DELETE', `/v1/nodes/${box.id}`);
    expect((await client.request('GET', `/v1/nodes/${box.id}`)).json.detail).toBe(
      'Folder does not exist',
    );

    const created = await client.request('POST', '/v1/uploads', undefined, {
      'tus-resumable': '1.0.0',
      'upload-length': '3',
      'upload-metadata': `filename ${Buffer.from('x').toString('base64')}`,
    });
    const other = await user();
    expect(
      (
        await other.client.request(
          'HEAD',
          new URL(String(created.headers.location)).pathname,
          undefined,
          { 'tus-resumable': '1.0.0' },
        )
      ).status,
    ).toBe(404);

    const service = new CloudClient(
      t.app,
      await t.token({ sub: accountId, scope: 'internal', svc: 'account' }),
    );
    expect((await service.request('PUT', '/v1/internal/avatars', undefined)).status).toBe(415);

    const [version] = await db()
      .select()
      .from(fileVersions)
      .where(eq(fileVersions.nodeId, file.nodeId!));
    await t.app.get(ScanService).scan(version!.id);
    expect(
      (await db().select().from(fileVersions).where(eq(fileVersions.id, version!.id)))[0]!
        .scanStatus,
    ).toBe('clean');

    const share = (await client.request('POST', `/v1/nodes/${root}/shares`, { permission: 'view' }))
      .json;
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/public/shares/${share.token}` })).json(),
    ).toMatchObject({ expiresAt: null, node: { kind: 'folder' } });
  });

  it('marks files the scanner cannot take as unscanned but downloadable', async () => {
    const lenient = await startApp({}, async (content) => {
      for await (const piece of content) void piece;
      return { status: 'unscanned', reason: 'INSTREAM size limit exceeded. ERROR' };
    });
    const client = new CloudClient(lenient.app, await lenient.token());
    const upload = await client.upload(Buffer.from('big file'), { filename: 'big.iso' });
    await lenient.app.get(ScanService).settled();
    expect((await client.request('GET', `/v1/nodes/${upload.nodeId}`)).json.scanStatus).toBe(
      'unscanned',
    );
    expect((await client.request('GET', `/v1/files/${upload.nodeId}/content`)).raw.toString()).toBe(
      'big file',
    );
    await lenient.close();
  });

  it('reports readiness of the database, Valkey and object storage', async () => {
    const ready = await t.app.inject({ method: 'GET', url: '/health/ready' });
    expect(ready.json()).toEqual({
      status: 'ok',
      checks: { database: 'ok', valkey: 'ok', objectStorage: 'ok' },
    });
  });

  it('purges old trash and expired uploads in the maintenance job and rescans stuck versions', async () => {
    const { client } = await user();
    const file = await client.upload(Buffer.from('old'), { filename: 'old.txt' });
    await scanned();
    await client.request('DELETE', `/v1/nodes/${file.nodeId}`);
    const later = new Date(Date.now() + 91 * 24 * 60 * 60 * 1000);
    const result = await runMaintenance(
      db(),
      t.app.get(NodesService),
      t.app.get(UploadsService),
      later,
    );
    expect(result.purged).toBeGreaterThanOrEqual(1);
    expect((await client.request('GET', '/v1/trash')).json.items).toEqual([]);

    const pending = await client.upload(Buffer.from('rescan me'), { filename: 'r.txt' });
    await scanned();
    await db()
      .update(fileVersions)
      .set({ scanStatus: 'pending', createdAt: new Date(Date.now() - 10 * 60 * 1000) })
      .where(eq(fileVersions.nodeId, pending.nodeId!));
    expect(await t.app.get(ScanService).sweep()).toBeGreaterThanOrEqual(1);
    await scanned();
    expect((await client.request('GET', `/v1/nodes/${pending.nodeId}`)).json.scanStatus).toBe(
      'clean',
    );
  });
});
