// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/proxy/proxy.test.ts
// Responsibility:   Implements proxy.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import type { GuardedRequest, GuardedResponse } from './guarded-fetch.js';
import { MAX_FEED_BYTES, MAX_IMAGE_BYTES, ProxyService } from './proxy.service.js';

const png = Buffer.from('89504e470d0a1a0a', 'hex');
const calendar = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n';

function answers(...responses: GuardedResponse[]) {
  const asked: GuardedRequest[] = [];
  const get = (options: GuardedRequest): Promise<GuardedResponse | null> => {
    asked.push(options);
    return Promise.resolve(responses.shift() ?? null);
  };
  return { asked, service: new ProxyService({ get }) };
}

const ok = (type: string, body: Buffer | string): GuardedResponse => ({
  status: 200,
  headers: { 'content-type': type },
  body: Buffer.from(body),
});

describe('image proxy', () => {
  it('passes an image through with its type and a private cache', async () => {
    const { service, asked } = answers(ok('image/png', png));
    const result = await service.image('https://cdn.example.org/a.png');
    expect(result).toMatchObject({ contentType: 'image/png', cacheSeconds: 86_400 });
    expect(result.body.equals(png)).toBe(true);
    expect(asked[0]?.maxBytes).toBe(MAX_IMAGE_BYTES);
    expect(asked[0]?.url.href).toBe('https://cdn.example.org/a.png');
  });

  it('reaches only the ports of the web, also after a redirect', async () => {
    const { service, asked } = answers(
      ok('image/png', png),
      { status: 302, headers: { location: 'https://cdn.example.org:8443/b.png' }, body: Buffer.alloc(0) },
    );
    await service.image('https://cdn.example.org:443/a.png');
    expect(asked).toHaveLength(1);
    await expect(service.image('https://cdn.example.org:6379/a.png')).rejects.toMatchObject({ status: 400 });
    await expect(service.image('http://cdn.example.org:22/a.png')).rejects.toMatchObject({ status: 400 });
    await expect(service.image('https://cdn.example.org/redirect')).rejects.toMatchObject({ status: 400 });
  });

  it('follows a redirect and checks the new address again', async () => {
    const { service, asked } = answers(
      { status: 302, headers: { location: '/b.png' }, body: Buffer.alloc(0) },
      ok('image/webp', png),
    );
    await service.image('https://cdn.example.org/a.png');
    expect(asked.map((entry) => entry.url.href)).toEqual([
      'https://cdn.example.org/a.png',
      'https://cdn.example.org/b.png',
    ]);
  });

  it('stops after three redirects', async () => {
    const hop: GuardedResponse = { status: 302, headers: { location: '/next' }, body: Buffer.alloc(0) };
    const { service } = answers(hop, hop, hop, hop, hop);
    await expect(service.image('https://cdn.example.org/a.png')).rejects.toMatchObject({ status: 508 });
  });

  it('refuses addresses that are not web addresses, carry credentials, or are not public', async () => {
    const { service } = answers();
    for (const target of ['ftp://example.org/a.png', 'https://user:pw@example.org/a.png', 'not a url']) {
      await expect(service.image(target)).rejects.toMatchObject({ status: 400 });
    }
    // The guarded request answers null for a private or unresolvable address.
    await expect(service.image('https://intranet.example/a.png')).rejects.toMatchObject({ status: 403 });
  });

  it('refuses content that is not an image, a failed answer and a body past the limit', async () => {
    await expect(
      answers(ok('text/html', '<p>x</p>')).service.image('https://cdn.example.org/a'),
    ).rejects.toMatchObject({ status: 502 });
    await expect(
      answers({ status: 404, headers: { 'content-type': 'image/png' }, body: png }).service.image(
        'https://cdn.example.org/a',
      ),
    ).rejects.toMatchObject({ status: 502 });
    await expect(
      answers({ status: 200, headers: { 'content-type': 'image/png' }, body: null }).service.image(
        'https://cdn.example.org/a',
      ),
    ).rejects.toMatchObject({ status: 413 });
  });
});

describe('calendar feed proxy', () => {
  it('reads a webcal address as https and passes the calendar on', async () => {
    const { service, asked } = answers(ok('text/calendar; charset=utf-8', calendar));
    const result = await service.calendarFeed('webcal://cal.example.org/team.ics');
    expect(asked[0]?.url.href).toBe('https://cal.example.org/team.ics');
    expect(asked[0]?.maxBytes).toBe(MAX_FEED_BYTES);
    expect(result).toMatchObject({ contentType: 'text/calendar; charset=utf-8', cacheSeconds: 300 });
    expect(result.body.toString()).toBe(calendar);
  });

  it('refuses a document that is not an iCalendar file', async () => {
    const { service } = answers(ok('text/plain', 'hello'));
    await expect(service.calendarFeed('https://cal.example.org/x')).rejects.toMatchObject({ status: 502 });
  });

  it('refuses a type that is neither calendar nor plain text', async () => {
    const { service } = answers(ok('text/html', calendar));
    await expect(service.calendarFeed('https://cal.example.org/x')).rejects.toMatchObject({ status: 502 });
  });
});

describe('proxy routes', () => {
  let h: Harness;
  beforeEach(async () => {
    h = await createHarness();
  });
  afterEach(async () => {
    await h.app.close();
  });
  const api = () => request(h.app.getHttpServer());
  const as = { authorization: `Bearer ${userToken('konto-jan')}` };

  it('need a person token', async () => {
    await api().get('/v1/me/proxy/image').query({ url: 'https://cdn.example.org/a.png' }).expect(401);
    await api().get('/v1/me/proxy/calendar-feed').query({ url: 'https://cdn.example.org/a.ics' }).expect(401);
  });

  it('refuse an address inside a private network without connecting', async () => {
    const image = await api().get('/v1/me/proxy/image').set(as).query({ url: 'http://127.0.0.1/a.png' }).expect(403);
    expect(image.body.type).toContain('address-not-allowed');
    await api().get('/v1/me/proxy/calendar-feed').set(as).query({ url: 'http://10.0.0.5/a.ics' }).expect(403);
  });

  it('validate the query', async () => {
    await api().get('/v1/me/proxy/image').set(as).expect(400);
    await api().get('/v1/me/proxy/image').set(as).query({ url: 'ftp://example.org/a.png' }).expect(400);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
