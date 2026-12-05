// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/feed-proxy.test.ts
// Responsibility:   Implements feed-proxy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { MAX_FEED_BYTES, proxyFeed } from './feed-proxy';

const ICS = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n';
const publicHost = () => Promise.resolve([{ address: '93.184.216.34' }]);
const ok = (body: BodyInit = ICS, type = 'text/calendar; charset=utf-8') =>
  new Response(body, { status: 200, headers: { 'content-type': type } });

describe('calendar feeds', () => {
  it('passes on a calendar from a public address with safe headers', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(ok()));
    const response = await proxyFeed('webcal://example.com/swieta.ics', {
      fetch: fetchImpl as never,
      resolve: publicHost,
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(ICS);
    expect(response.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(String((fetchImpl.mock.calls[0] as unknown as [URL])[0])).toBe('https://example.com/swieta.ics');
  });

  it('refuses addresses that are not web addresses, carry credentials or point into private networks', async () => {
    const fetchImpl = vi.fn();
    const options = { fetch: fetchImpl as never, resolve: publicHost };
    expect((await proxyFeed(null, options)).status).toBe(400);
    expect((await proxyFeed('nie adres', options)).status).toBe(400);
    expect((await proxyFeed('ftp://example.com/a.ics', options)).status).toBe(400);
    expect((await proxyFeed('https://u:p@example.com/a.ics', options)).status).toBe(400);
    expect((await proxyFeed('http://127.0.0.1/a.ics', options)).status).toBe(403);
    expect((await proxyFeed('http://[::1]/a.ics', options)).status).toBe(403);
    expect(
      (
        await proxyFeed('https://intranet.example/a.ics', {
          ...options,
          resolve: () => Promise.resolve([{ address: '10.0.0.5' }]),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await proxyFeed('https://nie-ma.example/a.ics', {
          ...options,
          resolve: () => Promise.reject(new Error('dns')),
        })
      ).status,
    ).toBe(403);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('follows redirects with the same checks and gives up after too many', async () => {
    const hops = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: '/inny.ics' } }))
      .mockResolvedValueOnce(ok());
    expect(
      (await proxyFeed('https://example.com/a.ics', { fetch: hops as never, resolve: publicHost })).status,
    ).toBe(200);
    const toPrivate = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, { status: 301, headers: { location: 'http://192.168.1.1/a.ics' } }),
      );
    expect(
      (
        await proxyFeed('https://example.com/a.ics', {
          fetch: toPrivate as never,
          resolve: (host) =>
            Promise.resolve([{ address: host === 'example.com' ? '93.184.216.34' : '192.168.1.1' }]),
        })
      ).status,
    ).toBe(403);
    const loop = vi.fn(() =>
      Promise.resolve(new Response(null, { status: 302, headers: { location: '/a.ics' } })),
    );
    expect(
      (
        await proxyFeed('https://example.com/a.ics', {
          fetch: loop as never,
          resolve: publicHost,
          maxRedirects: 2,
        })
      ).status,
    ).toBe(508);
  });

  it('refuses what is not a calendar, is too large, or cannot be fetched', async () => {
    const run = (response: Response | Error) =>
      proxyFeed('https://example.com/a.ics', {
        fetch: (() =>
          response instanceof Error ? Promise.reject(response) : Promise.resolve(response)) as never,
        resolve: publicHost,
      });
    expect((await run(new Error('sieć'))).status).toBe(502);
    expect(
      (await run(new Response('x', { status: 404, headers: { 'content-type': 'text/calendar' } }))).status,
    ).toBe(502);
    expect((await run(ok('<html></html>', 'text/html'))).status).toBe(502);
    expect((await run(ok('To nie jest kalendarz', 'text/plain'))).status).toBe(502);
    expect((await run(ok(ICS, 'text/calendar'))).status).toBe(200);
    expect(
      (
        await run(
          new Response(ICS, {
            status: 200,
            headers: { 'content-type': 'text/calendar', 'content-length': String(MAX_FEED_BYTES + 1) },
          }),
        )
      ).status,
    ).toBe(413);
    expect((await run(ok(`BEGIN:VCALENDAR${'x'.repeat(MAX_FEED_BYTES)}`))).status).toBe(413);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
