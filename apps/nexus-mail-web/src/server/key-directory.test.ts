// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/key-directory.test.ts
// Responsibility:   Implements key-directory.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import type { Resolver } from './image-proxy';
import { MAX_KEY_BYTES, proxyKeyDirectory } from './key-directory';

const ADDRESS = 'https://openpgpkey.example.org/.well-known/openpgpkey/example.org/hu/abc?l=anna';
const publicResolver: Resolver = () => Promise.resolve([{ address: '93.184.216.34' }]);
const KEY = new Uint8Array([0x99, 1, 2, 3]);

const options = (answer: () => Response | Promise<Response>, over: Record<string, unknown> = {}) => ({
  fetch: vi.fn((_url: URL | string, _init?: RequestInit) => Promise.resolve(answer())) as unknown as typeof fetch,
  resolve: publicResolver,
  ...over,
});

async function title(response: Response): Promise<string> {
  return ((await response.json()) as { title: string }).title;
}

describe('key directory proxy', () => {
  it('serves the key a directory returns, with headers that keep it from being run or cached publicly', async () => {
    const run = options(() => new Response(KEY));
    const response = await proxyKeyDirectory(ADDRESS, run);
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(KEY);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'content-type': 'application/octet-stream',
      'cache-control': 'private, max-age=300',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
    });
    const [url, init] = (run.fetch as unknown as { mock: { calls: [URL, RequestInit][] } }).mock.calls[0]!;
    expect(url.href).toBe(ADDRESS);
    expect(init).toMatchObject({ redirect: 'manual', headers: { accept: 'application/octet-stream' } });
  });

  it('refuses an address that is not a URL, not https, not a key directory path, or has credentials', async () => {
    for (const target of [null, 'not a url', 'http://example.org/.well-known/openpgpkey/hu/a', 'https://example.org/other', 'https://user:pw@example.org/.well-known/openpgpkey/hu/a']) {
      const response = await proxyKeyDirectory(target, options(() => new Response(KEY)));
      expect(response.status).toBe(400);
    }
    expect(await title(await proxyKeyDirectory('not a url', options(() => new Response(KEY))))).toBe('Invalid key directory address');
    expect(await title(await proxyKeyDirectory('https://example.org/other', options(() => new Response(KEY))))).toBe(
      'Unsupported key directory address',
    );
  });

  it('never connects to a private network, whether the host is a name or an address, also when it does not resolve', async () => {
    const run = options(() => new Response(KEY));
    const privateName = await proxyKeyDirectory(ADDRESS, { ...run, resolve: () => Promise.resolve([{ address: '10.0.0.5' }]) });
    expect(privateName.status).toBe(403);
    const privateLiteral = await proxyKeyDirectory('https://127.0.0.1/.well-known/openpgpkey/hu/a', run);
    expect(privateLiteral.status).toBe(403);
    const publicLiteral = await proxyKeyDirectory('https://93.184.216.34/.well-known/openpgpkey/hu/a', run);
    expect(publicLiteral.status).toBe(200);
    const bracketed = await proxyKeyDirectory('https://[::1]/.well-known/openpgpkey/hu/a', run);
    expect(bracketed.status).toBe(403);
    const unresolved = await proxyKeyDirectory(ADDRESS, { ...run, resolve: () => Promise.reject(new Error('NXDOMAIN')) });
    expect(unresolved.status).toBe(403);
    expect(await title(unresolved)).toBe('Key directory address not allowed');
  });

  it('follows a redirect by hand and checks the new address again', async () => {
    const answers = [
      () => new Response(null, { status: 302, headers: { location: 'https://keys.example.org/.well-known/openpgpkey/hu/b' } }),
      () => new Response(KEY),
    ];
    const run = options(() => answers.shift()!());
    expect((await proxyKeyDirectory(ADDRESS, run)).status).toBe(200);
    expect(run.fetch).toHaveBeenCalledTimes(2);
    const toOtherPath = options(() => new Response(null, { status: 301, headers: { location: 'https://evil.example/elsewhere' } }));
    expect((await proxyKeyDirectory(ADDRESS, toOtherPath)).status).toBe(400);
    const toInternal = options(() => new Response(null, { status: 301, headers: { location: 'https://localhost/.well-known/openpgpkey/hu/a' } }), {
      resolve: (host: string) => Promise.resolve([{ address: host === 'localhost' ? '127.0.0.1' : '93.184.216.34' }]),
    });
    expect((await proxyKeyDirectory(ADDRESS, toInternal)).status).toBe(403);
  });

  it('gives up after too many redirects and on a redirect that is no address', async () => {
    const loop = options(() => new Response(null, { status: 302, headers: { location: ADDRESS } }));
    const response = await proxyKeyDirectory(ADDRESS, loop);
    expect(response.status).toBe(508);
    expect(loop.fetch).toHaveBeenCalledTimes(3);
    const shorter = options(() => new Response(null, { status: 302, headers: { location: ADDRESS } }), { maxRedirects: 0 });
    expect(await title(await proxyKeyDirectory(ADDRESS, shorter))).toBe('Too many redirects');
    const broken = options(() => new Response(null, { status: 302, headers: { location: 'http://[bad' } }));
    expect((await proxyKeyDirectory(ADDRESS, broken)).status).toBe(502);
  });

  it('treats a directory without the key as no key, and other failures as unavailable', async () => {
    expect((await proxyKeyDirectory(ADDRESS, options(() => new Response('', { status: 404 })))).status).toBe(404);
    expect((await proxyKeyDirectory(ADDRESS, options(() => new Response('', { status: 500 })))).status).toBe(502);
    const unreachable = options(() => Promise.reject(new Error('refused')) as never);
    const response = await proxyKeyDirectory(ADDRESS, unreachable);
    expect(response.status).toBe(502);
    expect(await title(response)).toBe('Key directory unavailable');
  });

  it('refuses a key that is larger than the limit, announced or not', async () => {
    const announced = options(() => new Response(KEY, { headers: { 'content-length': String(MAX_KEY_BYTES + 1) } }));
    expect(await title(await proxyKeyDirectory(ADDRESS, announced))).toBe('Key too large');
    const unannounced = options(() => new Response(new Uint8Array(MAX_KEY_BYTES + 10)));
    expect((await proxyKeyDirectory(ADDRESS, unannounced)).status).toBe(413);
  });

  it('reports a body that cannot be read as an unavailable directory', async () => {
    const stream = new ReadableStream({
      pull(controller) {
        controller.error(new Error('reset'));
      },
    });
    const response = await proxyKeyDirectory(ADDRESS, options(() => new Response(stream)));
    expect(response.status).toBe(502);
  });

  it('uses the pinned fetch and the system resolver when none are given', async () => {
    const response = await proxyKeyDirectory('https://127.0.0.1/.well-known/openpgpkey/hu/a');
    expect(response.status).toBe(403);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
