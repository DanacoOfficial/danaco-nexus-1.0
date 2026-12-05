// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/test/server.test.ts
// Responsibility:   Implements server.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHash, generateKeyPairSync, verify } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CupSigner } from '../src/cup.js';
import { IntakeFullError } from '../src/intake.js';
import type { Release } from '../src/omaha.js';
import {
  createUpdateServer,
  type IntakeSink,
  MAX_BODY_BYTES,
  parseByteRange,
} from '../src/server.js';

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

describe('package repository', () => {
  const root = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'repo-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'repo', 'dists', 'stable'), { recursive: true });
  mkdirSync(join(root, 'repo', 'pool'), { recursive: true });
  mkdirSync(join(root, 'repo', 'android', 'staging'), { recursive: true });
  // The former stage name stays as a link, so addresses published before the rename keep working.
  symlinkSync('staging', join(root, 'repo', 'android', 'przedsionek'));
  writeFileSync(join(root, 'repo', 'dists', 'stable', 'InRelease'), 'signed index');
  writeFileSync(join(root, 'repo', 'pool', 'nexus-one_1.0_amd64.deb'), 'deb');
  writeFileSync(join(root, 'repo', 'android', 'staging', 'NexusOne.apk'), '0123456789');
  writeFileSync(join(root, 'secret'), 'outside');
  const repoServer = createUpdateServer({
    releases: () => [],
    signer: new CupSigner([{ version: 3, privateKey }]),
    sink,
    serverName: 'test',
    repoDir: join(root, 'repo'),
  });
  let repo = '';
  beforeAll(async () => {
    await new Promise<void>((resolve) => repoServer.listen(0, '127.0.0.1', resolve));
    repo = `http://127.0.0.1:${(repoServer.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((resolve) => repoServer.close(() => resolve())));

  it('serves the signed apt repository and nothing outside it', async () => {
    const index = await fetch(`${repo}/repo/dists/stable/InRelease`);
    expect(index.status).toBe(200);
    expect(index.headers.get('cache-control')).toBe('no-cache');
    expect(index.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await index.text()).toBe('signed index');
    const deb = await fetch(`${repo}/repo/pool/nexus-one_1.0_amd64.deb`);
    expect(deb.headers.get('content-type')).toBe('application/vnd.debian.binary-package');
    expect(deb.headers.get('cache-control')).toContain('immutable');
    // An encoded "../" stays in the path and is decoded only by the handler.
    expect((await fetch(`${repo}/repo/..%2fsecret`)).status).toBe(404);
    // Dot segments are resolved by the URL parser before routing.
    expect((await fetch(`${repo}/repo/%2e%2e/secret`)).status).toBe(405);
    expect((await fetch(`${repo}/repo/missing`)).status).toBe(404);
    // A malformed percent-encoding names no file: 404, not a server error.
    expect((await fetch(`${repo}/repo/pool/%E0%A4%A`)).status).toBe(404);
    expect((await fetch(`${repo}/repo/dists`)).status).toBe(404);
  });

  it('serves an APK with its type and answers byte ranges so a phone can resume a download', async () => {
    const url = `${repo}/repo/android/staging/NexusOne.apk`;
    const whole = await fetch(url);
    expect(whole.status).toBe(200);
    expect(whole.headers.get('content-type')).toBe('application/vnd.android.package-archive');
    expect(whole.headers.get('accept-ranges')).toBe('bytes');
    expect(await whole.text()).toBe('0123456789');

    const ranged = async (range: string, extra: Record<string, string> = {}) =>
      fetch(url, { headers: { range, ...extra } });
    const middle = await ranged('bytes=2-5');
    expect(middle.status).toBe(206);
    expect(middle.headers.get('content-range')).toBe('bytes 2-5/10');
    expect(middle.headers.get('content-length')).toBe('4');
    expect(await middle.text()).toBe('2345');
    expect(await (await ranged('bytes=7-')).text()).toBe('789');
    expect(await (await ranged('bytes=-3')).text()).toBe('789');
    const clipped = await ranged('bytes=8-100');
    expect(clipped.headers.get('content-range')).toBe('bytes 8-9/10');
    expect(await clipped.text()).toBe('89');

    const beyond = await ranged('bytes=20-30');
    expect(beyond.status).toBe(416);
    expect(beyond.headers.get('content-range')).toBe('bytes */10');
    // Not a usable range: the whole file, as the standard asks.
    for (const range of ['bytes=5-2', 'bytes=0-1,3-4', 'items=0-1', 'bytes=-']) {
      const answer = await ranged(range);
      expect(answer.status, range).toBe(200);
      expect(await answer.text()).toBe('0123456789');
    }
    // The file has no validator, so a conditional range gets the whole file.
    const conditional = await ranged('bytes=2-5', { 'if-range': '"x"' });
    expect(conditional.status).toBe(200);
    expect(await conditional.text()).toBe('0123456789');
  });

  it('serves the same APK under the former stage name', async () => {
    const former = await fetch(`${repo}/repo/android/przedsionek/NexusOne.apk`);
    const current = await fetch(`${repo}/repo/android/staging/NexusOne.apk`);
    expect(former.status).toBe(200);
    expect(await former.text()).toBe(await current.text());
  });

  it('answers HEAD for release files with their size and no body', async () => {
    const head = await fetch(`${repo}/repo/android/staging/NexusOne.apk`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.headers.get('content-length')).toBe('10');
    expect(await head.text()).toBe('');
    expect((await fetch(`${repo}/repo/missing`, { method: 'HEAD' })).status).toBe(404);
    expect(
      (await fetch(`${repo}/repo/pool/nexus-one_1.0_amd64.deb`, { method: 'PUT' })).status,
    ).toBe(405);
  });
});

describe('byte ranges', () => {
  it('reads one range of a file of known size', () => {
    expect(parseByteRange(undefined, 10)).toBeUndefined();
    expect(parseByteRange('bytes=0-0', 10)).toEqual({ start: 0, end: 0 });
    expect(parseByteRange('bytes=0-', 10)).toEqual({ start: 0, end: 9 });
    expect(parseByteRange('bytes=-4', 10)).toEqual({ start: 6, end: 9 });
    expect(parseByteRange('bytes=-40', 10)).toEqual({ start: 0, end: 9 });
    expect(parseByteRange('bytes=9-9', 10)).toEqual({ start: 9, end: 9 });
    expect(parseByteRange(' bytes=1-2 ', 10)).toEqual({ start: 1, end: 2 });
    expect(parseByteRange('bytes=10-', 10)).toBe('unsatisfiable');
    expect(parseByteRange('bytes=-0', 10)).toBe('unsatisfiable');
    expect(parseByteRange('bytes=0-', 0)).toBe('unsatisfiable');
    expect(parseByteRange('bytes=3-1', 10)).toBeUndefined();
    expect(parseByteRange('bytes=a-b', 10)).toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
