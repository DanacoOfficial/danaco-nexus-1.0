import { createHash, generateKeyPairSync, verify } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CupSigner } from '../src/cup.js';
import { IntakeFullError } from '../src/intake.js';
import type { Release } from '../src/omaha.js';
import { createUpdateServer, type IntakeSink, MAX_BODY_BYTES } from '../src/server.js';

const APPID = '{app}';
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const releases: Release[] = [
  {
    appid: APPID,
    version: '2.0',
    channel: 'stable',
    platform: 'linux',
    arch: 'x64',
    full: { url: 'https://dl.test/2.crx3', sha256: 'h2', size: 10 },
    installer: { path: 'install.sh' },
  },
];
const stored: { kind: string; body: string; type: string }[] = [];
const logs: Record<string, unknown>[] = [];
const sink: IntakeSink = {
  crashReport: async (body, type) => {
    if (body.toString() === 'explode') throw new Error('disk full');
    if (body.toString() === 'quota') throw new IntakeFullError('crash intake quota reached');
    stored.push({ kind: 'crash', body: body.toString(), type });
  },
  eventLog: async (body, type) => void stored.push({ kind: 'log', body: body.toString(), type }),
  threatReport: async (host) => {
    if (host === 'full.example') throw new IntakeFullError('threat quota reached');
    stored.push({ kind: 'threat', body: host, type: '' });
  },
};
const server = createUpdateServer({
  releases: () => releases,
  signer: new CupSigner([{ version: 3, privateKey }]),
  sink,
  threatList: () => ({
    body: Buffer.from('# list\nfull.example\nshop.example.com\n'),
    etag: '"threats"',
  }),
  serverName: 'test',
  now: () => new Date(Date.UTC(2026, 8, 30)),
  log: (entry) => void logs.push(entry),
});
let base = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const sha256 = (data: string) => createHash('sha256').update(data).digest();
const checkBody = JSON.stringify({
  request: {
    protocol: '4.0',
    acceptformat: 'download,crx3',
    os: { platform: 'linux', arch: 'x86_64' },
    apps: [{ appid: APPID, version: '1.0', updatecheck: {} }],
  },
});

describe('update server', () => {
  it('answers update checks with a CUP proof the client accepts', async () => {
    const res = await fetch(`${base}/service/update2/json?cup2key=3:bm9uY2U&cup2hreq=x`, {
      method: 'POST',
      body: checkBody,
    });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text.startsWith(")]}'\n")).toBe(true);
    const body = JSON.parse(text.slice(5));
    expect(body.response.apps[0].updatecheck.nextversion).toBe('2.0');
    const proof = res.headers.get('x-cup-server-proof')!;
    expect(res.headers.get('etag')).toBe(`W/"${proof}"`);
    const [sig, hash] = proof.split(':');
    expect(hash).toBe(sha256(checkBody).toString('hex'));
    const inner = createHash('sha256')
      .update(sha256(checkBody))
      .update(sha256(text))
      .update('3:bm9uY2U')
      .digest();
    expect(verify('sha256', inner, publicKey, Buffer.from(sig!, 'hex'))).toBe(true);
    expect(logs.at(-1)).toMatchObject({ msg: 'updatecheck', apps: [APPID], test: false });
  });

  it('rejects checks without a usable CUP key or body', async () => {
    const post = (query: string, body: string) =>
      fetch(`${base}/service/update2/json${query}`, { method: 'POST', body });
    const missing = await post('', checkBody);
    expect(missing.status).toBe(400);
    expect(missing.headers.get('content-type')).toBe('application/problem+json');
    expect((await missing.json()).detail).toBe('cup2key is required');
    expect((await post('?cup2key=9:abc', checkBody)).status).toBe(400);
    expect((await (await post('?cup2key=3:abc', 'nope')).json()).detail).toBe('Body is not JSON');
    const old = await post('?cup2key=3:abc', JSON.stringify({ request: { protocol: '3.1' } }));
    expect((await old.json()).detail).toBe('Not an Omaha 4.0 request');
    const huge = await post('?cup2key=3:abc', 'x'.repeat(MAX_BODY_BYTES + 1));
    expect(huge.status).toBe(413);
  });

  it('stores crash reports and event logs', async () => {
    const crash = await fetch(`${base}/cr/report`, {
      method: 'POST',
      body: 'minidump',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
    });
    expect(crash.status).toBe(204);
    expect((await fetch(`${base}/log/`, { method: 'POST', body: '{"e":1}' })).status).toBe(204);
    expect((await fetch(`${base}/log`, { method: 'POST', body: 'x' })).status).toBe(204);
    expect(stored[0]).toEqual({
      kind: 'crash',
      body: 'minidump',
      type: 'multipart/form-data; boundary=x',
    });
    expect(stored[1]).toMatchObject({ kind: 'log', type: 'text/plain;charset=UTF-8' });
    expect((await fetch(`${base}/cr/report`, { method: 'POST', body: '' })).status).toBe(400);
    const failed = await fetch(`${base}/cr/report`, { method: 'POST', body: 'explode' });
    expect(failed.status).toBe(500);
    expect(logs.at(-1)).toMatchObject({ msg: 'request failed', path: '/cr/report' });
    // A full daily quota is a refusal the client may retry later, not a server failure.
    const full = await fetch(`${base}/cr/report`, { method: 'POST', body: 'quota' });
    expect(full.status).toBe(503);
  });

  it('keeps only the host of a report about a host on the threat list', async () => {
    const send = (body: string) => fetch(`${base}/protection/report`, { method: 'POST', body });
    const accepted = await send('{"host":"Shop.Example.com","email":"a@b.c"}');
    expect(accepted.status).toBe(204);
    expect(stored.at(-1)).toEqual({ kind: 'threat', body: 'shop.example.com', type: '' });
    // The browser blocks subdomains of a listed host, so a report may name one.
    expect((await send('{"host":"login.shop.example.com"}')).status).toBe(204);
    expect(stored.at(-1)!.body).toBe('login.shop.example.com');
    const before = stored.length;
    expect((await send('{"host":"other.example"}')).status).toBe(422);
    expect((await send('{"host":"example.com"}')).status).toBe(422);
    expect(stored).toHaveLength(before);
    expect((await send('{"host":"not a host"}')).status).toBe(400);
    expect((await send('{"host":42}')).status).toBe(400);
    expect((await send('nonsense')).status).toBe(400);
    expect((await send(`{"host":"${'a'.repeat(2000)}.example"}`)).status).toBe(413);
    expect((await send('{"host":"full.example"}')).status).toBe(503);
  });

  it('stops reading chunked bodies above the limit and defaults the content type', async () => {
    const { request } = await import('node:http');
    const status = await new Promise<number>((resolve, reject) => {
      const req = request(`${base}/service/update2/json?cup2key=3:abc`, { method: 'POST' });
      req.on('response', (res) => resolve(res.statusCode!));
      req.on('error', () => resolve(413));
      const chunk = 'x'.repeat(64 * 1024);
      for (let i = 0; i < 5; i += 1) req.write(chunk);
      req.end();
      setTimeout(() => reject(new Error('timeout')), 5000);
    });
    expect(status).toBe(413);

    const typeless = await new Promise<number>((resolve) => {
      const req = request(`${base}/log/`, { method: 'POST' });
      req.on('response', (res) => resolve(res.statusCode!));
      req.end('raw');
    });
    expect(typeless).toBe(204);
    expect(stored.at(-1)).toMatchObject({ kind: 'log', type: 'application/octet-stream' });
  });

  it('serves health and rejects other routes and methods', async () => {
    const health = await fetch(`${base}/healthz`);
    expect(await health.text()).toBe('ok');
    expect((await fetch(`${base}/service/update2/json`)).status).toBe(405);
    expect((await fetch(`${base}/other`, { method: 'POST', body: 'x' })).status).toBe(404);
    // No repository configured on this server.
    expect((await fetch(`${base}/repo/dists/stable/InRelease`)).status).toBe(404);
  });
});

describe('release files and package repositories', () => {
  const root = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'repo-'));
  mkdirSync(join(root, 'repo', 'dists', 'stable'), { recursive: true });
  mkdirSync(join(root, 'repo', 'pool'), { recursive: true });
  mkdirSync(join(root, 'repo', 'windows', 'produkcja'), { recursive: true });
  mkdirSync(join(root, 'repo', 'android', 'przedsionek'), { recursive: true });
  mkdirSync(join(root, 'repo', 'linux'), { recursive: true });
  writeFileSync(join(root, 'repo', 'dists', 'stable', 'InRelease'), 'signed index');
  writeFileSync(join(root, 'repo', 'pool', 'nexus-one_1.0_amd64.deb'), 'deb');
  writeFileSync(join(root, 'repo', 'nexus-one.repo'), '[nexus-one]');
  writeFileSync(join(root, 'repo', 'nexus-one.asc'), 'key');
  writeFileSync(join(root, 'repo', 'wydania.json'), '{}');
  writeFileSync(join(root, 'repo', 'linux', 'nexus-one.tar.xz'), 'archive');
  writeFileSync(join(root, 'repo', 'windows', 'produkcja', 'NexusOneSetup.exe'), 'setup');
  writeFileSync(join(root, 'repo', 'android', 'przedsionek', 'NexusOne.apk'), 'apk');
  writeFileSync(join(root, 'secret'), 'outside');
  const start = async (repoPublic?: readonly string[]) => {
    const instance = createUpdateServer({
      releases: () => [],
      signer: new CupSigner([{ version: 3, privateKey }]),
      sink,
      serverName: 'test',
      repoDir: join(root, 'repo'),
      ...(repoPublic ? { repoPublic } : {}),
    });
    await new Promise<void>((resolve) => instance.listen(0, '127.0.0.1', resolve));
    return { instance, url: `http://127.0.0.1:${(instance.address() as AddressInfo).port}` };
  };
  // Until the Linux release (owner decision 71): the default serves only Windows and Android.
  let repo = '';
  let linux = '';
  let defaultServer: Server;
  let linuxServer: Server;
  beforeAll(async () => {
    const first = await start();
    defaultServer = first.instance;
    repo = first.url;
    const second = await start([
      'windows',
      'android',
      'dists',
      'pool',
      'rpm',
      'nexus-one.asc',
      'nexus-one.repo',
      'linux',
    ]);
    linuxServer = second.instance;
    linux = second.url;
  });
  afterAll(async () => {
    await new Promise<void>((resolve) => defaultServer.close(() => resolve()));
    await new Promise<void>((resolve) => linuxServer.close(() => resolve()));
  });

  it('serves the release files of Windows and Android by default', async () => {
    const setup = await fetch(`${repo}/repo/windows/produkcja/NexusOneSetup.exe`);
    expect(setup.status).toBe(200);
    expect(await setup.text()).toBe('setup');
    const apk = await fetch(`${repo}/repo/android/przedsionek/NexusOne.apk`);
    expect(apk.status).toBe(200);
    expect(apk.headers.get('content-type')).toBe('application/vnd.android.package-archive');
    expect(apk.headers.get('cache-control')).toBe('no-cache');
  });

  it('does not serve the apt and dnf repositories, the archive or the manifest', async () => {
    for (const path of [
      'dists/stable/InRelease',
      'pool/nexus-one_1.0_amd64.deb',
      'nexus-one.repo',
      'nexus-one.asc',
      'linux/nexus-one.tar.xz',
      'wydania.json',
      'dists',
    ]) {
      expect((await fetch(`${repo}/repo/${path}`)).status, path).toBe(404);
    }
    // The name is taken from the resolved path: a public prefix does not open a hidden name.
    const hidden = await fetch(`${repo}/repo/windows%2f..%2fdists%2fstable%2fInRelease`);
    expect(hidden.status).toBe(404);
    const dotted = await fetch(`${repo}/repo/android/../dists/stable/InRelease`);
    expect(dotted.status).toBe(404);
  });

  it('serves the signed apt repository once the Linux release names it', async () => {
    const index = await fetch(`${linux}/repo/dists/stable/InRelease`);
    expect(index.status).toBe(200);
    expect(index.headers.get('cache-control')).toBe('no-cache');
    expect(index.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await index.text()).toBe('signed index');
    const deb = await fetch(`${linux}/repo/pool/nexus-one_1.0_amd64.deb`);
    expect(deb.headers.get('content-type')).toBe('application/vnd.debian.binary-package');
    expect(deb.headers.get('cache-control')).toContain('immutable');
    expect((await fetch(`${linux}/repo/nexus-one.repo`)).status).toBe(200);
    // The manifest is not in the list of the Linux release either: the product page has its own copy.
    expect((await fetch(`${linux}/repo/wydania.json`)).status).toBe(404);
    // An encoded "../" stays in the path and is decoded only by the handler.
    expect((await fetch(`${linux}/repo/..%2fsecret`)).status).toBe(404);
    // Dot segments are resolved by the URL parser before routing.
    expect((await fetch(`${linux}/repo/%2e%2e/secret`)).status).toBe(405);
    expect((await fetch(`${linux}/repo/missing`)).status).toBe(404);
    // A malformed percent-encoding names no file: 404, not a server error.
    expect((await fetch(`${linux}/repo/pool/%E0%A4%A`)).status).toBe(404);
    expect((await fetch(`${linux}/repo/dists`)).status).toBe(404);
  });
});
