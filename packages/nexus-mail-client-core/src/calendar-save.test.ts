// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/calendar-save.test.ts
// Responsibility:   Implements calendar-save.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, EventInput, Participant } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { saveCalendarEvent, suggestMeetingTimes } from './calendar-save.js';

const event = (over: Record<string, unknown> = {}): CalendarEvent =>
  ({
    id: 'ev1',
    title: 'Cykl',
    calendarIds: { cal1: true },
    start: '2026-11-02T09:00:00',
    duration: 'PT1H',
    timeZone: 'Europe/Warsaw',
    recurrenceRule: { frequency: 'daily' },
    ...over,
  }) as unknown as CalendarEvent;

describe('saving an event', () => {
  const controller = () => ({ saveEvent: vi.fn(() => Promise.resolve()), editOccurrence: vi.fn(() => Promise.resolve()) });
  const input = (over: Record<string, unknown> = {}) =>
    ({ calendarIds: { cal1: true }, title: 'Cykl', start: '2026-11-04T09:00:00', duration: 'PT1H', ...over }) as unknown as EventInput;

  it('stores a new event, an event that is not part of a series and a series saved without a scope', async () => {
    const target = controller();
    await saveCalendarEvent(target, input(), null, { event: null, occurrence: null }, 'UTC');
    expect(target.saveEvent).toHaveBeenLastCalledWith(expect.anything(), undefined);
    const stored = event();
    await saveCalendarEvent(target, input(), 'all', { event: stored, occurrence: null }, 'UTC');
    expect(target.saveEvent).toHaveBeenLastCalledWith(expect.anything(), stored);
    const occurrence = { recurrenceId: '2026-11-04T09:00:00', localStart: '2026-11-04T09:00:00', event: stored };
    await saveCalendarEvent(target, input(), null, { event: stored, occurrence }, 'UTC');
    expect(target.saveEvent).toHaveBeenCalledTimes(3);
    await saveCalendarEvent(target, input(), 'this', { event: stored, occurrence: { ...occurrence, recurrenceId: null } as never }, 'UTC');
    expect(target.saveEvent).toHaveBeenCalledTimes(4);
    expect(target.editOccurrence).not.toHaveBeenCalled();
  });

  it('changes only one occurrence and leaves the rule of the series alone', async () => {
    const target = controller();
    const stored = event();
    const occurrence = { recurrenceId: '2026-11-04T09:00:00', localStart: '2026-11-04T09:00:00', event: stored };
    await saveCalendarEvent(target, input({ title: 'Inaczej', recurrenceRule: { frequency: 'weekly' } }), 'this', { event: stored, occurrence }, 'Europe/Warsaw');
    const [, , changes, scope, zone] = target.editOccurrence.mock.calls[0] as unknown as [unknown, unknown, Record<string, unknown>, string, string];
    expect(changes).toMatchObject({ title: 'Inaczej' });
    expect(changes).not.toHaveProperty('recurrenceRule');
    expect([scope, zone]).toEqual(['this', 'Europe/Warsaw']);
  });

  it('passes the change of this and the following occurrences with its rule', async () => {
    const target = controller();
    const stored = event();
    const occurrence = { recurrenceId: '2026-11-04T09:00:00', localStart: '2026-11-04T09:00:00', event: stored };
    await saveCalendarEvent(target, input({ recurrenceRule: { frequency: 'weekly' } }), 'following', { event: stored, occurrence }, 'UTC');
    const [, , changes, scope] = target.editOccurrence.mock.calls[0] as unknown as [unknown, unknown, Record<string, unknown>, string];
    expect(changes).toMatchObject({ recurrenceRule: { frequency: 'weekly' } });
    expect(scope).toBe('following');
  });

  it('moves the whole series by the shift of the occurrence that was edited', async () => {
    const target = controller();
    const stored = event();
    const occurrence = { recurrenceId: '2026-11-04T09:00:00', localStart: '2026-11-04T09:00:00', event: stored };
    await saveCalendarEvent(target, input({ start: '2026-11-04T10:30:00' }), 'all', { event: stored, occurrence }, 'UTC');
    const [, , changes, scope] = target.editOccurrence.mock.calls[0] as unknown as [unknown, unknown, Record<string, unknown>, string];
    expect(scope).toBe('all');
    expect(changes).toMatchObject({ start: '2026-11-02T10:30:00' });
  });

  it('keeps the start of the series when the edit did not move the occurrence, whichever starts are missing', async () => {
    const target = controller();
    const stored = event({ start: undefined });
    const occurrence = { recurrenceId: 'r', localStart: '2026-11-04T09:00:00', event: stored };
    const unmoved = input({ start: undefined });
    await saveCalendarEvent(target, unmoved, 'all', { event: stored, occurrence }, 'UTC');
    const [, , changes] = target.editOccurrence.mock.calls[0] as unknown as [unknown, unknown, Record<string, unknown>];
    expect(changes).toMatchObject({ start: '2026-11-04T09:00:00' });
  });
});

describe('suggesting meeting times', () => {
  const guest = (address: string, name?: string) =>
    ({ '@type': 'Participant', calendarAddress: address, ...(name ? { name } : {}) }) as Participant;

  it('asks for the busy periods of everyone invited but the owner and says whose are unknown', async () => {
    const busyOf = vi.fn((address: string) => Promise.resolve(address === 'ola@example.pl' ? [] : null));
    const result = await suggestMeetingTimes({
      participants: {
        owner: guest('mailto:jan@example.pl', 'Jan'),
        p1: guest('mailto:ola@example.pl', 'Ola'),
        p2: guest('MAILTO:ewa@example.pl'),
        p3: guest('sala@example.pl', 'Sala'),
      },
      day: '2026-11-09',
      minutes: 60,
      zone: 'Europe/Warsaw',
      own: () => [],
      busyOf,
    });
    expect(busyOf.mock.calls.map((call) => call[0])).toEqual(['ola@example.pl', 'ewa@example.pl', 'sala@example.pl']);
    expect(result.unknown).toEqual(['ewa@example.pl', 'Sala']);
    expect(result.slots.length).toBe(10);
    expect(result.slots[0]).toBe('2026-11-09T09:00:00');
    for (const slot of result.slots) expect(slot).toMatch(/^2026-11-\d\dT\d\d:(00|30):00$/);
  });

  it('leaves out times when the person is busy, and honours the limit and the number of days', async () => {
    const own = vi.fn((from: Date) => [{ start: from.getTime() + 8 * 3600_000, end: from.getTime() + 13 * 3600_000 }]);
    const result = await suggestMeetingTimes({
      participants: {},
      day: '2026-11-09',
      minutes: 30,
      zone: 'UTC',
      own,
      busyOf: () => Promise.resolve(null),
      days: 1,
      limit: 3,
    });
    expect(own).toHaveBeenCalledTimes(1);
    expect(result.slots.length).toBeLessThanOrEqual(3);
    for (const slot of result.slots) expect(slot.startsWith('2026-11-09T')).toBe(true);
    expect(result.slots.some((slot) => slot < '2026-11-09T13:00:00')).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
