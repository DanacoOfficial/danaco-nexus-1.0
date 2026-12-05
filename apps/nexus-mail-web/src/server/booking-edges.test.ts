// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/booking-edges.test.ts
// Responsibility:   Implements booking-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { ownerBooking, publicBook, publicSlots } from './booking';
import { bookingFixture } from './test-support/owner-calendar';

const page = {
  slug: 'jan-30',
  title: 'Rozmowa',
  description: '',
  durationMinutes: 30,
  bufferMinutes: 0,
  minNoticeMinutes: 60,
  maxDaysAhead: 30,
  timeZone: 'Europe/Warsaw',
  days: [1, 2, 3, 4, 5],
  startMinute: 540,
  endMinute: 1020,
  calendarId: null as string | null,
  location: '',
  enabled: true,
};

const headers = {
  'x-requested-with': 'nexus',
  origin: 'https://mail.example.com',
  'content-type': 'application/json',
};
const own = (method: string, body?: unknown) =>
  new Request('https://mail.example.com/api/booking', {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const visit = (body: string) =>
  new Request('https://mail.example.com/api/booking/jan-30', { method: 'POST', headers, body });

const guest = { name: 'Ola Nowak', email: 'ola@example.com', note: '' };

async function publishedPage(overrides: Partial<typeof page> = {}) {
  const fixture = bookingFixture();
  const response = await ownerBooking(own('PUT', { ...page, ...overrides }), fixture.context());
  expect(response.status).toBe(200);
  return fixture;
}

/** Answers one method call of the calendar server itself and leaves the others to the fixture. */
function intercept(
  base: typeof fetch,
  method: string,
  reply: (id: string) => [string, Record<string, unknown>, string],
): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof init?.body === 'string') {
      const { methodCalls } = JSON.parse(init.body) as { methodCalls: [string, unknown, string][] };
      const call = methodCalls.find(([name]) => name === method);
      if (call && methodCalls.length === 1) {
        return Promise.resolve(Response.json({ sessionState: 's1', methodResponses: [reply(call[2])] }));
      }
    }
    return base(input, init);
  }) as typeof fetch;
}

const calendar = (id: string, isDefault: boolean) => ({
  id,
  name: id,
  isDefault,
  isSubscribed: true,
  sortOrder: 0,
});

describe('the page of the person who made it when the server has no booking service', () => {
  it('shows the page as inactive and still removes it, without asking the control plane', async () => {
    const fixture = await publishedPage();
    const offline = fixture.context({ grants: null });
    expect(await (await ownerBooking(own('GET'), offline)).json()).toMatchObject({
      page: { slug: 'jan-30' },
      active: false,
    });
    expect((await ownerBooking(own('DELETE'), offline)).status).toBe(204);
    expect(fixture.grantCalls.revoked).toBe(0);
  });

  it('removes the page also when the control plane cannot withdraw the consent', async () => {
    const fixture = await publishedPage();
    const failing = {
      ...fixture.context().grants,
      revoke: () => Promise.reject(new Error('unreachable')),
    };
    expect((await ownerBooking(own('DELETE'), fixture.context({ grants: failing as never }))).status).toBe(
      204,
    );
    expect(await fixture.store.forOwner('sub-1')).toBeNull();
  });

  it('passes on a failure of the control plane that it does not know', async () => {
    const fixture = bookingFixture();
    const broken = {
      ...fixture.context().grants,
      grant: () => Promise.reject(new Error('boom')),
    };
    await expect(
      ownerBooking(own('PUT', page), fixture.context({ grants: broken as never })),
    ).rejects.toThrow('boom');
  });

  it('refuses a page whose body is not JSON', async () => {
    const fixture = bookingFixture();
    const request = new Request('https://mail.example.com/api/booking', {
      method: 'PUT',
      headers,
      body: 'to nie jest JSON',
    });
    expect((await ownerBooking(request, fixture.context())).status).toBe(400);
  });

  it('tells visitors that the page is not available', async () => {
    const fixture = await publishedPage();
    const offline = fixture.context({ grants: null, sessionId: undefined });
    expect((await publicSlots('jan-30', '2026-10-12', offline)).status).toBe(503);
    const booking = JSON.stringify({ ...guest, slot: '2026-10-12T09:00:00.000Z' });
    expect((await publicBook(visit(booking), 'jan-30', offline)).status).toBe(503);
  });
});

describe('looking up the free times', () => {
  it('reads the clock when the context gives none', async () => {
    const fixture = await publishedPage();
    const context = fixture.context({ sessionId: undefined });
    delete (context as { now?: unknown }).now;
    const response = await publicSlots('jan-30', '2026-10-12', context);
    expect(response.status).toBe(200);
    expect(((await response.json()) as { slots: string[] }).slots).toEqual([]);
  });

  it('answers 502 when the account of the page has no availability service', async () => {
    const fixture = await publishedPage();
    const withoutPrincipals = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await fixture.server.fetchImpl(input, init);
      if (!String(input).endsWith('/.well-known/jmap')) return response;
      const session = (await response.json()) as { primaryAccounts: Record<string, string> };
      delete session.primaryAccounts['urn:ietf:params:jmap:principals'];
      return Response.json(session);
    }) as typeof fetch;
    const context = fixture.context({ fetch: withoutPrincipals, sessionId: undefined });
    expect((await publicSlots('jan-30', '2026-10-12', context)).status).toBe(502);
  });
});

describe('booking a time', () => {
  it('finds a time that belongs to the next day in UTC but to the day asked for in the zone of the page', async () => {
    const fixture = await publishedPage({ startMinute: 0, endMinute: 120, days: [0, 1, 2, 3, 4, 5, 6] });
    const slot = '2026-10-12T22:30:00.000Z';
    const response = await publicBook(visit(JSON.stringify({ ...guest, slot })), 'jan-30', fixture.context());
    expect(response.status).toBe(201);
    const event = (fixture.server.calls.saved[0]?.['create'] as { event: Record<string, unknown> }).event;
    expect(event['start']).toBe('2026-10-13T00:30:00');
  });

  it('saves into the calendar the page names, else the default one, else the first', async () => {
    const calendars = [calendar('c2', false), calendar('c3', true)];
    const slot = '2026-10-12T07:00:00.000Z';
    const books = async (calendarId: string | null, list: ReturnType<typeof calendar>[]) => {
      const fixture = await publishedPage({ calendarId });
      const context = fixture.context({
        fetch: intercept(fixture.server.fetchImpl, 'Calendar/get', (id) => ['Calendar/get', { list }, id]),
      });
      const response = await publicBook(visit(JSON.stringify({ ...guest, slot })), 'jan-30', context);
      expect(response.status).toBe(201);
      const event = (fixture.server.calls.saved[0]?.['create'] as { event: { calendarIds: object } }).event;
      return Object.keys(event.calendarIds);
    };
    expect(await books('c2', calendars)).toEqual(['c2']);
    expect(await books('missing', calendars)).toEqual(['c3']);
    expect(await books(null, [calendar('c4', false), calendar('c5', false)])).toEqual(['c4']);
  });

  it('answers 502 when the person has no calendar at all', async () => {
    const fixture = await publishedPage();
    const context = fixture.context({
      fetch: intercept(fixture.server.fetchImpl, 'Calendar/get', (id) => ['Calendar/get', { list: [] }, id]),
    });
    const body = JSON.stringify({ ...guest, slot: '2026-10-12T07:00:00.000Z' });
    expect((await publicBook(visit(body), 'jan-30', context)).status).toBe(502);
  });

  it('answers 502 when the event cannot be saved', async () => {
    const fixture = await publishedPage();
    const context = fixture.context({
      fetch: intercept(fixture.server.fetchImpl, 'CalendarEvent/set', (id) => [
        'error',
        { type: 'serverFail' },
        id,
      ]),
    });
    const body = JSON.stringify({ ...guest, slot: '2026-10-12T07:00:00.000Z' });
    expect((await publicBook(visit(body), 'jan-30', context)).status).toBe(502);
  });

  it('refuses a request whose body is not JSON', async () => {
    const fixture = await publishedPage();
    expect((await publicBook(visit('to nie jest JSON'), 'jan-30', fixture.context())).status).toBe(400);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
