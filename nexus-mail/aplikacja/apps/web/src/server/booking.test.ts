import { describe, expect, it } from 'vitest';
import { ownerBooking, publicBook, publicSlots } from './booking';
import { bookingFixture } from './test-support/owner-calendar';

const page = {
  slug: 'jan-30',
  title: 'Rozmowa',
  description: 'Krótka rozmowa',
  durationMinutes: 30,
  bufferMinutes: 0,
  minNoticeMinutes: 60,
  maxDaysAhead: 30,
  timeZone: 'Europe/Warsaw',
  days: [1, 2, 3, 4, 5],
  startMinute: 540,
  endMinute: 1020,
  calendarId: null,
  location: 'Biuro',
  enabled: true,
};

const own = (method: string, body?: unknown) =>
  new Request('https://mail.example.com/api/booking', {
    method,
    headers: {
      'x-requested-with': 'nexus',
      origin: 'https://mail.example.com',
      'content-type': 'application/json',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const visit = (body: unknown, extra: Record<string, string> = {}) =>
  new Request('https://mail.example.com/api/booking/jan-30', {
    method: 'POST',
    headers: {
      'x-requested-with': 'nexus',
      origin: 'https://mail.example.com',
      'content-type': 'application/json',
      ...extra,
    },
    body: JSON.stringify(body),
  });

async function published(options: Parameters<typeof bookingFixture>[0] = {}) {
  const fixture = bookingFixture(options);
  const response = await ownerBooking(own('PUT', page), fixture.context());
  expect(response.status).toBe(200);
  return fixture;
}

describe('the owner of a booking page', () => {
  it('publishes, reads and removes the page', async () => {
    const fixture = bookingFixture();
    const context = fixture.context();
    expect(await (await ownerBooking(own('GET'), context)).json()).toEqual({ page: null });
    const saved = await ownerBooking(own('PUT', page), context);
    expect(await saved.json()).toMatchObject({ page: { slug: 'jan-30' }, active: true });
    expect(await (await ownerBooking(own('GET'), context)).json()).toMatchObject({
      page: { slug: 'jan-30' },
      active: true,
    });
    expect((await ownerBooking(own('DELETE'), context)).status).toBe(204);
    expect(await (await ownerBooking(own('GET'), context)).json()).toEqual({ page: null });
  });

  it('refuses without a session, from another site, with a bad page or a taken address', async () => {
    const fixture = bookingFixture();
    expect((await ownerBooking(own('GET'), fixture.context({ sessionId: undefined }))).status).toBe(401);
    fixture.state.ended = true;
    expect((await ownerBooking(own('GET'), fixture.context())).status).toBe(401);
    fixture.state.ended = false;
    const foreign = new Request('https://mail.example.com/api/booking', {
      method: 'PUT',
      body: JSON.stringify(page),
    });
    expect((await ownerBooking(foreign, fixture.context())).status).toBe(403);
    expect((await ownerBooking(own('PUT', { slug: 'x' }), fixture.context())).status).toBe(400);
    expect((await ownerBooking(own('PATCH'), fixture.context())).status).toBe(405);
    await fixture.store.publish({
      subject: 'ktos-inny',
      sessionId: 's',
      address: 'a@b.pl',
      name: 'A',
      page: { ...page } as never,
    });
    expect((await ownerBooking(own('PUT', page), fixture.context())).status).toBe(409);
  });

  it('keeps the session of the owner with the page and refuses the owner once it has ended', async () => {
    const fixture = await published();
    fixture.state.ended = false;
    const record = await fixture.store.forOwner('sub-1');
    expect(record?.sessionId).toBe('session-1');
    fixture.state.ended = true;
    expect((await ownerBooking(own('GET'), fixture.context())).status).toBe(401);
  });

  it('answers when the session cannot give a mail token', async () => {
    const fixture = bookingFixture();
    const sessions = {
      get: () => Promise.resolve({ subject: 'sub-1', email: 'jan@example.com', name: 'Jan' }),
      mailToken: () => Promise.reject(Object.assign(new Error('no mailbox'), { name: 'NoMailboxError' })),
    };
    await expect(
      ownerBooking(own('PUT', page), fixture.context({ sessions: sessions as never })),
    ).rejects.toThrow('no mailbox');
  });
});

describe('a visitor of a booking page', () => {
  it('sees the page without private details', async () => {
    const fixture = await published();
    const response = await publicSlots('jan-30', null, fixture.context({ sessionId: undefined }));
    const body = (await response.json()) as { page: Record<string, unknown>; slots: string[] };
    expect(body.slots).toEqual([]);
    expect(body.page).toMatchObject({
      slug: 'jan-30',
      title: 'Rozmowa',
      owner: 'Jan Kowalski',
      durationMinutes: 30,
    });
    expect(JSON.stringify(body)).not.toContain('session-1');
    expect(JSON.stringify(body)).not.toContain('jan@example.com');
    expect((await publicSlots('nie-ma', null, fixture.context())).status).toBe(404);
  });

  it('gets the free times of a day without the busy ones', async () => {
    const fixture = await published({
      busy: [{ utcStart: '2026-10-12T08:00:00Z', utcEnd: '2026-10-12T09:00:00Z', busyStatus: 'confirmed' }],
    });
    const response = await publicSlots('jan-30', '2026-10-12', fixture.context({ sessionId: undefined }));
    const { slots } = (await response.json()) as { slots: string[] };
    expect(slots[0]).toBe('2026-10-12T07:00:00.000Z');
    expect(slots).not.toContain('2026-10-12T08:00:00.000Z');
    expect(slots).not.toContain('2026-10-12T08:30:00.000Z');
    expect(slots).toContain('2026-10-12T09:00:00.000Z');
    expect(fixture.server.calls.availabilityFor).toEqual(['p1']);
  });

  it('is refused for a bad date, a switched-off page, an ended session, unknown availability and too many looks', async () => {
    const fixture = await published();
    expect((await publicSlots('jan-30', 'jutro', fixture.context())).status).toBe(400);
    fixture.state.ended = true;
    expect((await publicSlots('jan-30', '2026-10-12', fixture.context())).status).toBe(503);
    fixture.state.ended = false;
    const unknown = await published({ known: false });
    expect((await publicSlots('jan-30', '2026-10-12', unknown.context())).status).toBe(502);
    const off = bookingFixture();
    await ownerBooking(own('PUT', { ...page, enabled: false }), off.context());
    expect((await publicSlots('jan-30', '2026-10-12', off.context())).status).toBe(404);
    const busy = await published();
    for (let index = 0; index < 60; index += 1) await publicSlots('jan-30', null, busy.context());
    expect((await publicSlots('jan-30', null, busy.context())).status).toBe(429);
  });

  it('books a free time: the event is saved with the guest invited', async () => {
    const fixture = await published();
    const response = await publicBook(
      visit({
        slot: '2026-10-12T07:00:00.000Z',
        name: 'Ola Nowak',
        email: 'ola@example.com',
        note: 'Pytanie',
      }),
      'jan-30',
      fixture.context({ sessionId: undefined }),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, start: '2026-10-12T07:00:00.000Z' });
    const [saved] = fixture.server.calls.saved;
    expect(saved).toMatchObject({ sendSchedulingMessages: true });
    const event = (saved?.['create'] as { event: Record<string, unknown> }).event;
    expect(event).toMatchObject({
      title: 'Rozmowa',
      start: '2026-10-12T09:00:00',
      timeZone: 'Europe/Warsaw',
      calendarIds: { c1: true },
    });
    expect(JSON.stringify(event['participants'])).toContain('mailto:ola@example.com');
  });

  it('does not book a time that is taken, outside the hours, or with bad data', async () => {
    const fixture = await published({
      busy: [{ utcStart: '2026-10-12T07:00:00Z', utcEnd: '2026-10-12T08:00:00Z', busyStatus: 'confirmed' }],
    });
    const guest = { name: 'Ola', email: 'ola@example.com', note: '' };
    expect(
      (await publicBook(visit({ ...guest, slot: '2026-10-12T07:00:00.000Z' }), 'jan-30', fixture.context()))
        .status,
    ).toBe(409);
    expect(
      (await publicBook(visit({ ...guest, slot: '2026-10-12T03:00:00.000Z' }), 'jan-30', fixture.context()))
        .status,
    ).toBe(409);
    expect(
      (
        await publicBook(
          visit({ ...guest, email: 'zle', slot: '2026-10-12T09:00:00.000Z' }),
          'jan-30',
          fixture.context(),
        )
      ).status,
    ).toBe(400);
    expect((await publicBook(visit({ ...guest, slot: 'kiedyś' }), 'jan-30', fixture.context())).status).toBe(
      400,
    );
    expect((await publicBook(visit({}), 'jan-30', fixture.context())).status).toBe(400);
    expect(fixture.server.calls.saved).toEqual([]);
  });

  it('is refused from another site, ignores a robot that fills the hidden field, and is limited', async () => {
    const fixture = await published();
    const guest = { name: 'Ola', email: 'ola@example.com', note: '', slot: '2026-10-12T09:00:00.000Z' };
    const foreign = new Request('https://mail.example.com/api/booking/jan-30', {
      method: 'POST',
      body: JSON.stringify(guest),
    });
    expect((await publicBook(foreign, 'jan-30', fixture.context())).status).toBe(403);
    const robot = await publicBook(
      visit({ ...guest, website: 'http://spam.example' }),
      'jan-30',
      fixture.context(),
    );
    expect(robot.status).toBe(200);
    expect(fixture.server.calls.saved).toEqual([]);
    for (let index = 0; index < 4; index += 1)
      await publicBook(visit({ ...guest, email: 'zle' }), 'jan-30', fixture.context());
    expect((await publicBook(visit(guest), 'jan-30', fixture.context())).status).toBe(429);
  });

  it('answers 404 for an unknown page and 503 when the owner session has ended', async () => {
    const fixture = await published();
    const guest = { name: 'Ola', email: 'ola@example.com', note: '', slot: '2026-10-12T09:00:00.000Z' };
    expect((await publicBook(visit(guest), 'nie-ma', fixture.context())).status).toBe(404);
    fixture.state.ended = true;
    expect((await publicBook(visit(guest), 'jan-30', fixture.context())).status).toBe(503);
  });
});
