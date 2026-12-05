// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/image-proxy.test.ts
// Responsibility:   Implements image-proxy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  guardedLookup,
  isPrivateAddress,
  MAX_IMAGE_BYTES,
  proxyImage,
  readLimited,
  type Resolver,
} from './image-proxy';

describe('guardedLookup (DNS rebinding)', () => {
  function run(resolve: Resolver, all: boolean) {
    return new Promise<{ error: Error | null; address: unknown; family: number | undefined }>((done) => {
      guardedLookup(resolve)('host.example', { all }, (error, address, family) => {
        done({ error, address, family });
      });
    });
  }

  it('connects only to public addresses', async () => {
    const both: Resolver = () => Promise.resolve([{ address: '93.184.216.34' }, { address: '2606:2800::1' }]);
    expect(await run(both, false)).toEqual({ error: null, address: '93.184.216.34', family: 4 });
    expect((await run(both, true)).address).toEqual([
      { address: '93.184.216.34', family: 4 },
      { address: '2606:2800::1', family: 6 },
    ]);
  });

  it('refuses a private answer, an empty answer and resolver failures', async () => {
    const mixed: Resolver = () => Promise.resolve([{ address: '93.184.216.34' }, { address: '127.0.0.1' }]);
    expect((await run(mixed, false)).error?.message).toBe('Image address not allowed');
    expect((await run(() => Promise.resolve([]), false)).error?.message).toBe('Image address not allowed');
    expect((await run(() => Promise.reject(new Error('ENOTFOUND')), false)).error?.message).toBe('ENOTFOUND');
    expect((await run(() => Promise.reject('x'), true)).error?.message).toBe('lookup failed');
  });
});

const publicResolver: Resolver = (host) =>
  Promise.resolve(host === 'internal.example' ? [{ address: '10.0.0.5' }] : [{ address: '93.184.216.34' }]);

function upstream(responses: Record<string, () => Response>) {
  const requested: { url: string; init: RequestInit }[] = [];
  const fetchImpl = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    requested.push({ url, init: init ?? {} });
    const answer = responses[url];
    return answer ? Promise.resolve(answer()) : Promise.reject(new TypeError('fetch failed'));
  }) as typeof fetch;
  return { fetchImpl, requested };
}

describe('private address detection', () => {
  it.each([
    ['127.0.0.1', true],
    ['10.1.2.3', true],
    ['172.16.0.1', true],
    ['192.168.1.1', true],
    ['169.254.169.254', true],
    ['100.64.0.1', true],
    ['::1', true],
    ['fd00::1', true],
    ['fe80::1', true],
    ['::ffff:127.0.0.1', true],
    ['::ffff:93.184.216.34', false],
    ['not-an-ip', true],
    ['93.184.216.34', false],
    ['2606:2800:220:1:248:1893:25c8:1946', false],
  ])('%s -> %s', (address, expected) => {
    expect(isPrivateAddress(address)).toBe(expected);
  });
});

describe('image proxy', () => {
  it('returns images without forwarding cookies or the referrer', async () => {
    const { fetchImpl, requested } = upstream({
      'https://cdn.example.com/a.png': () =>
        new Response(new Uint8Array([137, 80, 78, 71]), {
          headers: { 'content-type': 'image/png; charset=binary', 'set-cookie': 'x=1' },
        }),
    });
    const response = await proxyImage('https://cdn.example.com/a.png', {
      fetch: fetchImpl,
      resolve: publicResolver,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'");
    const headers = requested[0]?.init.headers as Record<string, string>;
    expect(Object.keys(headers)).toEqual(['accept', 'user-agent']);
  });

  it('rejects invalid addresses, credentials, other schemes and private networks', async () => {
    const { fetchImpl, requested } = upstream({});
    const options = { fetch: fetchImpl, resolve: publicResolver };
    expect((await proxyImage(null, options)).status).toBe(400);
    expect((await proxyImage('not a url', options)).status).toBe(400);
    expect((await proxyImage('ftp://cdn.example.com/a.png', options)).status).toBe(400);
    expect((await proxyImage('https://user:pw@cdn.example.com/a.png', options)).status).toBe(400);
    expect((await proxyImage('http://127.0.0.1:12080/jmap/session', options)).status).toBe(403);
    expect((await proxyImage('http://[::1]/x.png', options)).status).toBe(403);
    expect((await proxyImage('http://internal.example/x.png', options)).status).toBe(403);
    expect(
      (
        await proxyImage('http://unresolvable.example/x.png', {
          fetch: fetchImpl,
          resolve: () => Promise.reject(new Error('NXDOMAIN')),
        })
      ).status,
    ).toBe(403);
    expect(requested).toHaveLength(0);
  });

  it('re-checks every redirect target and limits the number of redirects', async () => {
    const { fetchImpl } = upstream({
      'https://cdn.example.com/r1': () =>
        new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data' } }),
      'https://cdn.example.com/loop': () =>
        new Response(null, { status: 302, headers: { location: '/loop' } }),
      'https://cdn.example.com/ok': () =>
        new Response(null, { status: 301, headers: { location: 'https://cdn.example.com/final.gif' } }),
      'https://cdn.example.com/final.gif': () =>
        new Response(new Uint8Array([71, 73, 70]), { headers: { 'content-type': 'image/gif' } }),
    });
    const options = { fetch: fetchImpl, resolve: publicResolver };
    expect((await proxyImage('https://cdn.example.com/r1', options)).status).toBe(403);
    expect((await proxyImage('https://cdn.example.com/loop', options)).status).toBe(508);
    expect((await proxyImage('https://cdn.example.com/ok', options)).status).toBe(200);
  });

  it('refuses non-images, failures and oversized bodies', async () => {
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    const { fetchImpl } = upstream({
      'https://cdn.example.com/page': () =>
        new Response('<html>', { headers: { 'content-type': 'text/html' } }),
      'https://cdn.example.com/svg': () =>
        new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }),
      'https://cdn.example.com/missing': () =>
        new Response(null, { status: 404, headers: { 'content-type': 'image/png' } }),
      'https://cdn.example.com/notype': () => new Response('x'),
      'https://cdn.example.com/declared': () =>
        new Response('x', {
          headers: { 'content-type': 'image/png', 'content-length': String(MAX_IMAGE_BYTES + 1) },
        }),
      'https://cdn.example.com/huge': () => new Response(big, { headers: { 'content-type': 'image/jpeg' } }),
    });
    const options = { fetch: fetchImpl, resolve: publicResolver };
    expect((await proxyImage('https://cdn.example.com/page', options)).status).toBe(502);
    // SVG can carry scripts, so it is not proxied.
    expect((await proxyImage('https://cdn.example.com/svg', options)).status).toBe(502);
    expect((await proxyImage('https://cdn.example.com/missing', options)).status).toBe(502);
    expect((await proxyImage('https://cdn.example.com/notype', options)).status).toBe(502);
    expect((await proxyImage('https://cdn.example.com/declared', options)).status).toBe(413);
    expect((await proxyImage('https://cdn.example.com/huge', options)).status).toBe(413);
    expect((await proxyImage('https://cdn.example.com/unreachable', options)).status).toBe(502);
  });

  it('stops reading a stream without Content-Length as soon as it passes the limit', async () => {
    let pulled = 0;
    let cancelled = false;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(1024 * 1024));
      },
      cancel() {
        cancelled = true;
      },
    });
    expect(await readLimited(new Response(endless), MAX_IMAGE_BYTES)).toBeNull();
    expect(cancelled).toBe(true);
    expect(pulled).toBeLessThan(MAX_IMAGE_BYTES / (1024 * 1024) + 3);
    const small = await readLimited(new Response(new Uint8Array([1, 2, 3])), MAX_IMAGE_BYTES);
    expect(Array.from(small ?? [])).toEqual([1, 2, 3]);
    expect(await readLimited(new Response(null), MAX_IMAGE_BYTES)).toEqual(new Uint8Array());
    const broken = new Response(
      new ReadableStream({
        pull(controller) {
          controller.error(new Error('reset'));
        },
      }),
      { headers: { 'content-type': 'image/png' } },
    );
    const { fetchImpl } = upstream({ 'https://cdn.example.com/broken': () => broken });
    const failed = await proxyImage('https://cdn.example.com/broken', {
      fetch: fetchImpl,
      resolve: publicResolver,
    });
    expect(failed.status).toBe(502);
  });

  it('accepts literal public addresses without resolving them and uses the system resolver by default', async () => {
    const { fetchImpl } = upstream({
      'http://93.184.216.34/a.webp': () =>
        new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/webp' } }),
    });
    expect((await proxyImage('http://93.184.216.34/a.webp', { fetch: fetchImpl })).status).toBe(200);
    expect((await proxyImage('http://localhost/a.png', { fetch: fetchImpl })).status).toBe(403);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
