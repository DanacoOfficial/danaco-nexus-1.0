// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant-host.test.ts
// Responsibility:   Implements assistant-host.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarApi } from '@nexus-mail/jmap-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const material = vi.hoisted(() => ({
  mailboxMaterial: vi.fn(),
  unreadMaterial: vi.fn(),
  calendarMaterial: vi.fn(),
  saveTask: vi.fn(),
  rescheduleEvent: vi.fn(),
}));
vi.mock('./assistant-material.js', () => material);

const { createAssistantHost } = await import('./assistant-host.js');

const mail = { queryIds: vi.fn(), emails: vi.fn() };
const now = () => new Date('2026-11-06T10:00:00Z');

/** A calendar with the given list of calendars; `save` is the spy that records what is stored. */
function calendarOf(calendars: { id: string; isDefault?: boolean }[]) {
  const save = vi.fn((_event: unknown) => Promise.resolve());
  const client = { calendars: () => Promise.resolve(calendars), save } as unknown as CalendarApi;
  return { client, save };
}

const host = (over: Partial<Parameters<typeof createAssistantHost>[0]> = {}) =>
  createAssistantHost({
    mail: mail as never,
    calendar: null,
    inboxId: 'inbox',
    categories: [{ id: 'praca', name: 'Praca', extra: 1 } as never],
    timeZone: 'Europe/Warsaw',
    categorize: vi.fn(() => Promise.resolve()),
    now,
    ...over,
  });

const EVENT = { title: 'Spotkanie', start: '2026-11-07T09:00:00+01:00', durationMinutes: 45 };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('reading material', () => {
  it('searches the mailbox for a question and reads the unread messages of the inbox', async () => {
    material.mailboxMaterial.mockResolvedValue([{ id: 'm1' }]);
    material.unreadMaterial.mockResolvedValue([{ id: 'm2' }]);
    const assistant = host();
    expect(await assistant.searchMailbox('faktura')).toEqual([{ id: 'm1' }]);
    expect(material.mailboxMaterial).toHaveBeenCalledWith(mail, 'faktura');
    expect(await assistant.unread()).toEqual([{ id: 'm2' }]);
    expect(material.unreadMaterial).toHaveBeenCalledWith(mail, 'inbox');
  });

  it('has no unread messages to offer without an inbox', async () => {
    expect(await host({ inboxId: undefined }).unread()).toEqual([]);
    expect(material.unreadMaterial).not.toHaveBeenCalled();
  });

  it('reads the calendar only for an account that has one, from the current time', async () => {
    expect(host().calendar).toBeNull();
    const { client } = calendarOf([]);
    material.calendarMaterial.mockResolvedValue([{ id: 'e1' }]);
    const assistant = host({ calendar: () => Promise.resolve(client) });
    expect(await assistant.calendar?.()).toEqual([{ id: 'e1' }]);
    expect(material.calendarMaterial).toHaveBeenCalledWith(client, now());
  });

  it('hands over the categories by identifier and name, the zone and the clock', () => {
    const assistant = host();
    expect(assistant.categories).toEqual([{ id: 'praca', name: 'Praca' }]);
    expect(assistant.timeZone).toBe('Europe/Warsaw');
    expect(assistant.now()).toEqual(now());
    const real = createAssistantHost({ mail: mail as never, calendar: null, inboxId: undefined, categories: [], timeZone: 'UTC', categorize: vi.fn() });
    expect(Math.abs(real.now().getTime() - Date.now())).toBeLessThan(5_000);
  });
});

describe('carrying out confirmed proposals', () => {
  it('adds an event to the default calendar, or to the first when none is the default', async () => {
    const withDefault = calendarOf([{ id: 'c1' }, { id: 'c2', isDefault: true }]);
    await host({ calendar: () => Promise.resolve(withDefault.client) }).addEvent(EVENT);
    expect(withDefault.save).toHaveBeenCalledWith({
      calendarIds: { c2: true },
      title: 'Spotkanie',
      start: '2026-11-07T09:00:00',
      timeZone: 'Europe/Warsaw',
      duration: 'PT45M',
    });
    const firstOnly = calendarOf([{ id: 'c1' }]);
    await host({ calendar: () => Promise.resolve(firstOnly.client) }).addEvent(EVENT);
    expect(firstOnly.save).toHaveBeenCalledWith(expect.objectContaining({ calendarIds: { c1: true } }));
  });

  it('cannot add an event to an account without a calendar', async () => {
    await expect(host().addEvent(EVENT)).rejects.toThrow('no calendar');
    const empty = calendarOf([]);
    await expect(host({ calendar: () => Promise.resolve(empty.client) }).addEvent(EVENT)).rejects.toThrow('no calendar');
    expect(empty.save).not.toHaveBeenCalled();
  });

  it('saves a task and moves an event through the calendar, and refuses both without one', async () => {
    const { client } = calendarOf([{ id: 'c1' }]);
    const assistant = host({ calendar: () => Promise.resolve(client) });
    await assistant.addTask({ title: 'Zadzwonić', due: '2026-11-07T10:00:00' });
    expect(material.saveTask).toHaveBeenCalledWith(client, { title: 'Zadzwonić', due: '2026-11-07T10:00:00' }, 'Europe/Warsaw');
    await assistant.reschedule({ eventId: 'e1', start: '2026-11-08T10:00:00', durationMinutes: 30 });
    expect(material.rescheduleEvent).toHaveBeenCalledWith(client, { eventId: 'e1', start: '2026-11-08T10:00:00', durationMinutes: 30 });
    await expect(host().addTask({ title: 'X' })).rejects.toThrow('no calendar');
    await expect(host().reschedule({ eventId: 'e', start: 's', durationMinutes: 1 })).rejects.toThrow('no calendar');
  });

  it('applies a category through the function it was given', async () => {
    const categorize = vi.fn((_emailId: string, _categoryId: string) => Promise.resolve());
    await host({ categorize }).categorize('m1', 'praca');
    expect(categorize).toHaveBeenCalledWith('m1', 'praca');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
