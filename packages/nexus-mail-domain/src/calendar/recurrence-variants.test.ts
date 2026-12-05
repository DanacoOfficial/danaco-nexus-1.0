// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/recurrence-variants.test.ts
// Responsibility:   Implements recurrence-variants.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, RecurrenceRule } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { expandEvent, expandEvents, occurrencesBefore, splitSeries } from './recurrence.js';

const WARSAW = 'Europe/Warsaw';
const WINDOW: [Date, Date] = [new Date('2026-01-01T00:00:00Z'), new Date('2028-12-31T00:00:00Z')];

function event(
  start: string,
  recurrenceRule: RecurrenceRule,
  extra: Partial<CalendarEvent> = {},
): CalendarEvent {
  return {
    id: 'e1',
    calendarIds: { c1: true },
    title: 'Seria',
    start,
    timeZone: WARSAW,
    duration: 'PT30M',
    recurrenceRule,
    ...extra,
  };
}

const days = (series: CalendarEvent) =>
  expandEvent(series, ...WINDOW, WARSAW).map((occurrence) => occurrence.localStart.slice(0, 10));

describe('series by weekday position', () => {
  it('picks the first, the last and a missing fifth weekday of a month', () => {
    const first = event('2026-10-05T09:00:00', {
      frequency: 'monthly',
      count: 3,
      byDay: [{ day: 'mo', nthOfPeriod: 1 }],
    });
    expect(days(first)).toEqual(['2026-10-05', '2026-11-02', '2026-12-07']);
    const last = event('2026-10-30T09:00:00', {
      frequency: 'monthly',
      count: 3,
      byDay: [{ day: 'fr', nthOfPeriod: -1 }],
    });
    expect(days(last)).toEqual(['2026-10-30', '2026-11-27', '2026-12-25']);
    const fifth = event('2026-11-30T09:00:00', {
      frequency: 'monthly',
      count: 2,
      byDay: [{ day: 'mo', nthOfPeriod: 5 }],
    });
    expect(days(fifth)).toEqual(['2026-11-30', '2027-03-29']);
  });

  it('combines days of the month, counted from the end too, with weekdays', () => {
    const friday13 = event('2026-02-13T09:00:00', {
      frequency: 'monthly',
      count: 3,
      byMonthDay: [13],
      byDay: [{ day: 'fr' }],
    });
    expect(days(friday13)).toEqual(['2026-02-13', '2026-03-13', '2026-11-13']);
    const lastDay = event('2026-10-31T09:00:00', { frequency: 'monthly', count: 3, byMonthDay: [-1] });
    expect(days(lastDay)).toEqual(['2026-10-31', '2026-11-30', '2026-12-31']);
  });

  it('picks positions in a set, also counted from the end, and ignores positions out of range', () => {
    const lastWorkday = event('2026-10-30T09:00:00', {
      frequency: 'monthly',
      count: 3,
      byDay: [{ day: 'mo' }, { day: 'tu' }, { day: 'we' }, { day: 'th' }, { day: 'fr' }],
      bySetPosition: [-1, 99],
    });
    expect(days(lastWorkday)).toEqual(['2026-10-30', '2026-11-30', '2026-12-31']);
  });

  it('picks several positions of a set and lists them in time order', () => {
    const edges = event('2026-10-01T09:00:00', {
      frequency: 'monthly',
      count: 4,
      byDay: [{ day: 'mo' }, { day: 'tu' }, { day: 'we' }, { day: 'th' }, { day: 'fr' }],
      bySetPosition: [-1, 1],
    });
    expect(days(edges)).toEqual(['2026-10-01', '2026-10-30', '2026-11-02', '2026-11-30']);
  });

  it('skips the dates of a set that fall before the start', () => {
    const secondMonday = event('2026-10-12T09:00:00', {
      frequency: 'monthly',
      count: 2,
      byDay: [{ day: 'mo' }],
      bySetPosition: [1],
    });
    expect(days(secondMonday)).toEqual(['2026-10-12', '2026-11-02']);
  });

  it('keeps only the chosen months of a monthly series', () => {
    const december = event('2026-10-15T09:00:00', { frequency: 'monthly', count: 2, byMonth: ['12'] });
    expect(days(december)).toEqual(['2026-10-15', '2026-12-15']);
  });

  it('picks a position in the year of a yearly series and skips the dates before the start', () => {
    const yearly = event('2026-10-01T09:00:00', {
      frequency: 'yearly',
      count: 2,
      byMonth: ['3', '10'],
      byMonthDay: [1],
      bySetPosition: [1],
    });
    expect(days(yearly)).toEqual(['2026-10-01', '2027-03-01']);
  });
});

describe('daily and weekly series with filters', () => {
  it('keeps only the chosen months, days of the month and weekdays of a daily series', () => {
    const november = event('2026-10-30T09:00:00', { frequency: 'daily', count: 3, byMonth: ['11'] });
    expect(days(november)).toEqual(['2026-10-30', '2026-11-01', '2026-11-02']);
    const monthDays = event('2026-10-30T09:00:00', { frequency: 'daily', count: 4, byMonthDay: [-1, 15] });
    expect(days(monthDays)).toEqual(['2026-10-30', '2026-10-31', '2026-11-15', '2026-11-30']);
    const mondays = event('2026-10-30T09:00:00', { frequency: 'daily', count: 3, byDay: [{ day: 'mo' }] });
    expect(days(mondays)).toEqual(['2026-10-30', '2026-11-02', '2026-11-09']);
  });

  it('starts the week on Monday by default and on Sunday when asked', () => {
    const base: RecurrenceRule = {
      frequency: 'weekly',
      interval: 2,
      count: 4,
      byDay: [{ day: 'sa' }, { day: 'su' }],
    };
    expect(days(event('2026-10-17T09:00:00', base))).toEqual([
      '2026-10-17',
      '2026-10-18',
      '2026-10-31',
      '2026-11-01',
    ]);
    expect(days(event('2026-10-17T09:00:00', { ...base, firstDayOfWeek: 'su' }))).toEqual([
      '2026-10-17',
      '2026-10-25',
      '2026-10-31',
      '2026-11-08',
    ]);
  });

  it('keeps only the chosen months of a weekly series', () => {
    const weekly = event('2026-10-30T09:00:00', {
      frequency: 'weekly',
      count: 4,
      byDay: [{ day: 'mo' }, { day: 'fr' }],
      byMonth: ['11'],
    });
    expect(days(weekly)).toEqual(['2026-10-30', '2026-11-02', '2026-11-06', '2026-11-09']);
  });
});

describe('expanding series', () => {
  it('reads a floating series in the fallback zone', () => {
    const floating = event('2026-10-19T09:00:00', { frequency: 'daily', count: 2 }, { timeZone: null });
    const [first] = expandEvent(floating, ...WINDOW, WARSAW);
    expect(first?.start.toISOString()).toBe('2026-10-19T07:00:00.000Z');
  });

  it('orders occurrences that start together by their key', () => {
    const second: CalendarEvent = {
      ...event('2026-10-19T09:00:00', { frequency: 'daily', count: 1 }),
      id: 'b',
    };
    const first: CalendarEvent = { ...second, id: 'a' };
    expect(expandEvents([second, first], ...WINDOW, WARSAW).map((occurrence) => occurrence.eventId)).toEqual([
      'a',
      'b',
    ]);
  });

  it('leaves out an extra occurrence that lies outside the range', () => {
    const series = event(
      '2026-10-19T09:00:00',
      { frequency: 'daily', count: 2 },
      {
        recurrenceOverrides: {
          '2026-10-21T09:00:00': { title: 'W oknie' },
          '2030-01-01T09:00:00': { title: 'Poza oknem' },
        },
      },
    );
    const titles = expandEvent(series, ...WINDOW, WARSAW).map((occurrence) => occurrence.event.title);
    expect(titles).toEqual(['Seria', 'Seria', 'W oknie']);
  });

  it('stops counting at the safety limit', () => {
    const endless = event('2026-01-01T09:00:00', { frequency: 'daily' });
    expect(occurrencesBefore(endless, '2400-01-01T09:00:00', WARSAW)).toBe(50_000);
  });

  it('counts a single event as one occurrence before a later date', () => {
    const single: CalendarEvent = { id: 'x', calendarIds: {}, title: 'Jeden', start: '2026-10-19T09:00:00' };
    expect(occurrencesBefore(single, '2026-10-20T09:00:00')).toBe(1);
  });
});

describe('splitting a series', () => {
  const series = event(
    '2026-10-19T09:00:00',
    { frequency: 'weekly', until: '2027-06-30T00:00:00' },
    {
      uid: 'u-1',
      recurrenceOverrides: {
        '2026-10-26T09:00:00': { title: 'Przed' },
        '2026-11-09T09:00:00': { title: 'Po' },
      },
    },
  );

  it('carries the overrides from the changed occurrence on and keeps a series without a count endless', () => {
    const { truncate, created } = splitSeries(series, '2026-11-02T09:00:00', { title: 'Nowa' }, WARSAW);
    expect(truncate['recurrenceOverrides/2026-11-09T09:00:00']).toBeNull();
    expect(truncate).not.toHaveProperty(['recurrenceOverrides/2026-10-26T09:00:00']);
    expect(created.recurrenceOverrides).toEqual({ '2026-11-09T09:00:00': { title: 'Po' } });
    expect(created.recurrenceRule).toEqual({ frequency: 'weekly', until: '2027-06-30T00:00:00' });
    expect(created).toMatchObject({ title: 'Nowa', start: '2026-11-02T09:00:00' });
    expect(created).not.toHaveProperty('uid');
  });

  it('splits a series that has no overrides at all', () => {
    const plain = event('2026-10-19T09:00:00', { frequency: 'weekly', count: 5 });
    const { truncate, created } = splitSeries(plain, '2026-11-02T09:00:00', {}, WARSAW);
    expect(Object.keys(truncate)).toEqual(['recurrenceRule']);
    expect(created.recurrenceRule).toEqual({ frequency: 'weekly', count: 3 });
    expect(created).not.toHaveProperty('recurrenceOverrides');
  });

  it('takes the rule the person gave and carries no overrides then', () => {
    const rule: RecurrenceRule = { frequency: 'daily', count: 3 };
    const { created } = splitSeries(series, '2026-11-02T09:00:00', { recurrenceRule: rule }, WARSAW);
    expect(created.recurrenceRule).toEqual(rule);
    expect(created).not.toHaveProperty('recurrenceOverrides');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
