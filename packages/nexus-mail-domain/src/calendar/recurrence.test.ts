// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/recurrence.test.ts
// Responsibility:   Implements recurrence.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  endSeriesOn,
  excludeOccurrence,
  expandEvent,
  expandEvents,
  occurrencePatch,
  occurrencesBefore,
  splitSeries,
} from './recurrence.js';

const WARSAW = 'Europe/Warsaw';
const range = (from: string, to: string): [Date, Date] => [new Date(from), new Date(to)];

function event(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: 'e1',
    calendarIds: { c1: true },
    title: 'Spotkanie',
    start: '2026-10-19T09:00:00',
    timeZone: WARSAW,
    duration: 'PT30M',
    ...overrides,
  };
}

const locals = (events: ReturnType<typeof expandEvent>) => events.map((occurrence) => occurrence.localStart);

describe('single events', () => {
  it('returns an event that overlaps the range and nothing outside it', () => {
    const single = event({});
    expect(
      expandEvent(single, ...range('2026-10-19T00:00:00Z', '2026-10-20T00:00:00Z'), WARSAW),
    ).toHaveLength(1);
    expect(
      expandEvent(single, ...range('2026-10-20T00:00:00Z', '2026-10-21T00:00:00Z'), WARSAW),
    ).toHaveLength(0);
    expect(
      expandEvent(single, ...range('2026-10-19T07:20:00Z', '2026-10-19T07:40:00Z'), WARSAW),
    ).toHaveLength(1);
  });

  it('leaves out tasks and objects without a start', () => {
    const [from, to] = range('2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z');
    expect(expandEvent(event({ '@type': 'Task' }), from, to)).toEqual([]);
    expect(expandEvent({ id: 'x', calendarIds: {}, title: 'Bez początku' }, from, to)).toEqual([]);
  });

  it('keeps an all-day event as whole days and a floating one in the fallback zone', () => {
    const holiday = event({
      start: '2026-11-01T00:00:00',
      timeZone: null,
      showWithoutTime: true,
      duration: 'P2D',
    });
    const [occurrence] = expandEvent(
      holiday,
      ...range('2026-10-31T00:00:00Z', '2026-11-05T00:00:00Z'),
      WARSAW,
    );
    expect(occurrence?.allDay).toBe(true);
    expect(occurrence?.localEnd).toBe('2026-11-03T00:00:00');
    const floating = event({ timeZone: null });
    const [local] = expandEvent(floating, ...range('2026-10-19T00:00:00Z', '2026-10-20T00:00:00Z'), WARSAW);
    expect(local?.start.toISOString()).toBe('2026-10-19T07:00:00.000Z');
  });

  it('includes an event of zero length that starts in the range', () => {
    const point = event({ duration: 'PT0M' });
    expect(expandEvent(point, ...range('2026-10-19T00:00:00Z', '2026-10-20T00:00:00Z'), WARSAW)).toHaveLength(
      1,
    );
    expect(expandEvent(point, ...range('2026-10-19T07:00:01Z', '2026-10-20T00:00:00Z'), WARSAW)).toHaveLength(
      0,
    );
  });
});

describe('series', () => {
  it('repeats on chosen weekdays and keeps the local hour across the change to winter time', () => {
    const series = event({ recurrenceRule: { frequency: 'weekly', byDay: [{ day: 'mo' }, { day: 'we' }] } });
    const found = expandEvent(series, ...range('2026-10-19T00:00:00Z', '2026-11-05T00:00:00Z'), WARSAW);
    expect(locals(found)).toEqual([
      '2026-10-19T09:00:00',
      '2026-10-21T09:00:00',
      '2026-10-26T09:00:00',
      '2026-10-28T09:00:00',
      '2026-11-02T09:00:00',
      '2026-11-04T09:00:00',
    ]);
    expect(found.map((occurrence) => occurrence.start.toISOString().slice(11, 16))).toEqual([
      '07:00',
      '07:00',
      '08:00',
      '08:00',
      '08:00',
      '08:00',
    ]);
  });

  it('repeats on the last Friday of the month and honours the count', () => {
    const series = event({
      start: '2026-01-30T10:00:00',
      timeZone: 'UTC',
      recurrenceRule: { frequency: 'monthly', byDay: [{ day: 'fr', nthOfPeriod: -1 }], count: 4 },
    });
    expect(locals(expandEvent(series, ...range('2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z')))).toEqual([
      '2026-01-30T10:00:00',
      '2026-02-27T10:00:00',
      '2026-03-27T10:00:00',
      '2026-04-24T10:00:00',
    ]);
  });

  it('skips months that lack the day', () => {
    const series = event({
      start: '2026-01-31T10:00:00',
      timeZone: 'UTC',
      recurrenceRule: { frequency: 'monthly' },
    });
    const days = expandEvent(series, ...range('2026-01-01T00:00:00Z', '2026-07-01T00:00:00Z')).map((o) =>
      o.localStart.slice(0, 10),
    );
    expect(days).toEqual(['2026-01-31', '2026-03-31', '2026-05-31']);
  });

  it('repeats yearly on the same day, in chosen months and by position', () => {
    const birthday = event({
      start: '2024-02-29T08:00:00',
      timeZone: 'UTC',
      recurrenceRule: { frequency: 'yearly' },
    });
    expect(
      locals(expandEvent(birthday, ...range('2024-01-01T00:00:00Z', '2033-01-01T00:00:00Z'))).map((l) =>
        l.slice(0, 4),
      ),
    ).toEqual(['2024', '2028', '2032']);
    const quarterly = event({
      start: '2026-01-01T08:00:00',
      timeZone: 'UTC',
      recurrenceRule: { frequency: 'yearly', byMonth: ['1', '4', '7', '10'], byMonthDay: [1] },
    });
    expect(expandEvent(quarterly, ...range('2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z'))).toHaveLength(4);
    const lastWorkday = event({
      start: '2026-01-30T17:00:00',
      timeZone: 'UTC',
      recurrenceRule: {
        frequency: 'monthly',
        byDay: ['mo', 'tu', 'we', 'th', 'fr'].map((day) => ({ day: day as 'mo' })),
        bySetPosition: [-1],
      },
    });
    expect(
      locals(expandEvent(lastWorkday, ...range('2026-02-01T00:00:00Z', '2026-06-01T00:00:00Z'))),
    ).toEqual(['2026-02-27T17:00:00', '2026-03-31T17:00:00', '2026-04-30T17:00:00', '2026-05-29T17:00:00']);
  });

  it('steps by an interval and starts quickly on an old series', () => {
    const old = event({
      start: '2015-01-01T08:00:00',
      recurrenceRule: { frequency: 'daily', interval: 3 },
    });
    expect(
      locals(expandEvent(old, ...range('2026-10-12T00:00:00Z', '2026-10-20T00:00:00Z'), WARSAW)),
    ).toEqual(['2026-10-12T08:00:00', '2026-10-15T08:00:00', '2026-10-18T08:00:00']);
    const fortnight = event({ recurrenceRule: { frequency: 'weekly', interval: 2 } });
    expect(
      locals(expandEvent(fortnight, ...range('2026-10-19T00:00:00Z', '2026-12-01T00:00:00Z'), WARSAW)),
    ).toEqual(['2026-10-19T09:00:00', '2026-11-02T09:00:00', '2026-11-16T09:00:00', '2026-11-30T09:00:00']);
  });

  it('stops at a date and at a count', () => {
    const [from, to] = range('2026-10-01T00:00:00Z', '2027-01-01T00:00:00Z');
    expect(
      expandEvent(
        event({ start: '2026-10-12T08:00:00', recurrenceRule: { frequency: 'daily', count: 3 } }),
        from,
        to,
        WARSAW,
      ),
    ).toHaveLength(3);
    const until = event({
      start: '2026-10-12T08:00:00',
      recurrenceRule: { frequency: 'daily', until: '2026-10-14T08:00:00' },
    });
    expect(expandEvent(until, from, to, WARSAW)).toHaveLength(3);
    const utcUntil = event({
      start: '2026-10-12T08:00:00',
      recurrenceRule: { frequency: 'daily', until: '2026-10-13T06:00:00Z' },
    });
    expect(expandEvent(utcUntil, from, to, WARSAW)).toHaveLength(2);
    const dateUntil = event({
      start: '2026-10-12T08:00:00',
      recurrenceRule: { frequency: 'daily', until: '2026-10-14' },
    });
    expect(expandEvent(dateUntil, from, to, WARSAW)).toHaveLength(3);
  });

  it('applies removed and changed occurrences and adds extra ones', () => {
    const series = event({
      recurrenceRule: { frequency: 'weekly', byDay: [{ day: 'mo' }, { day: 'we' }] },
      recurrenceOverrides: {
        '2026-10-21T09:00:00': { excluded: true },
        '2026-10-26T09:00:00': { title: 'Przeniesione', start: '2026-10-27T11:00:00' },
        '2026-10-30T15:00:00': { title: 'Dodatkowe' },
      },
    });
    const found = expandEvent(series, ...range('2026-10-19T00:00:00Z', '2026-11-02T00:00:00Z'), WARSAW);
    expect(found.map((o) => `${o.localStart} ${o.event.title}`)).toEqual([
      '2026-10-19T09:00:00 Spotkanie',
      '2026-10-27T11:00:00 Przeniesione',
      '2026-10-28T09:00:00 Spotkanie',
      '2026-10-30T15:00:00 Dodatkowe',
    ]);
    expect(found[1]?.isException).toBe(true);
    expect(found[1]?.recurrenceId).toBe('2026-10-26T09:00:00');
    expect(found[0]?.isException).toBe(false);
  });

  it('expands many events in time order', () => {
    const first = event({ id: 'a', start: '2026-10-19T12:00:00' });
    const second = event({ id: 'b', start: '2026-10-19T08:00:00' });
    const found = expandEvents(
      [first, second],
      ...range('2026-10-19T00:00:00Z', '2026-10-20T00:00:00Z'),
      WARSAW,
    );
    expect(found.map((o) => o.eventId)).toEqual(['b', 'a']);
  });
});

describe('editing a series', () => {
  const series = event({
    start: '2026-10-12T08:00:00',
    timeZone: 'UTC',
    duration: 'PT1H',
    uid: 'uid-1',
    recurrenceRule: { frequency: 'daily', count: 3 },
    recurrenceOverrides: { '2026-10-14T08:00:00': { title: 'Zmienione' } },
  });

  it('writes patches for one occurrence', () => {
    expect(excludeOccurrence('2026-10-13T08:00:00')).toEqual({
      'recurrenceOverrides/2026-10-13T08:00:00': { excluded: true },
    });
    expect(occurrencePatch(series, '2026-10-14T08:00:00', { duration: 'PT2H' })).toEqual({
      'recurrenceOverrides/2026-10-14T08:00:00': { title: 'Zmienione', duration: 'PT2H' },
    });
    expect(occurrencePatch(series, '2026-10-13T08:00:00', { title: 'Inne' })).toEqual({
      'recurrenceOverrides/2026-10-13T08:00:00': { title: 'Inne' },
    });
  });

  it('counts the occurrences before one', () => {
    expect(occurrencesBefore(series, '2026-10-14T08:00:00')).toBe(2);
    expect(occurrencesBefore(series, '2026-10-12T08:00:00')).toBe(0);
    expect(occurrencesBefore({ id: 'x', calendarIds: {}, title: 'x' }, '2026-10-12T08:00:00')).toBe(0);
  });

  it('splits a series: the old one ends, the new one continues with the rest of the count', () => {
    const split = splitSeries(series, '2026-10-13T08:00:00', { title: 'Nowa seria' });
    expect(split.truncate).toEqual({
      recurrenceRule: { frequency: 'daily', until: '2026-10-13T07:59:00' },
      'recurrenceOverrides/2026-10-14T08:00:00': null,
    });
    expect(split.created).toMatchObject({
      title: 'Nowa seria',
      start: '2026-10-13T08:00:00',
      recurrenceRule: { frequency: 'daily', count: 2 },
      recurrenceOverrides: { '2026-10-14T08:00:00': { title: 'Zmienione' } },
    });
    expect(split.created).not.toHaveProperty('uid');
    expect(split.created).not.toHaveProperty('id');
  });

  it('lets the new series have its own rule and refuses to split a single event', () => {
    const split = splitSeries(series, '2026-10-13T08:00:00', { recurrenceRule: { frequency: 'weekly' } });
    expect(split.created.recurrenceRule).toEqual({ frequency: 'weekly' });
    expect(split.created).not.toHaveProperty('recurrenceOverrides');
    const removed = splitSeries(series, '2026-10-13T08:00:00', { recurrenceRule: null });
    expect(removed.created.recurrenceRule).toBeNull();
    expect(() => splitSeries(event({}), '2026-10-19T09:00:00', {})).toThrow(RangeError);
  });

  it('ends a series on a date', () => {
    expect(endSeriesOn({ frequency: 'daily', count: 5 }, '2026-12-31')).toEqual({
      frequency: 'daily',
      until: '2026-12-31T23:59:59',
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
