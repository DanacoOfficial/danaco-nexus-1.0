// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/availability.test.ts
// Responsibility:   Implements availability.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  busyFromOccurrences,
  busyFromServer,
  commonSlots,
  freeSlots,
  isFree,
  mergePeriods,
  workPeriods,
  type WorkHours,
} from './availability.js';
import { expandEvents } from './recurrence.js';
import { instantToLocal } from './zone.js';

const WARSAW = 'Europe/Warsaw';
const hours: WorkHours = { days: [1, 2, 3, 4, 5], startMinute: 540, endMinute: 1020, timeZone: WARSAW };
const at = (iso: string) => Date.parse(iso);
const localTimes = (slots: number[]) => slots.map((slot) => instantToLocal(slot, WARSAW).slice(11, 16));

describe('periods', () => {
  it('merges overlapping and touching periods and drops empty ones', () => {
    expect(
      mergePeriods([
        { start: 5, end: 8 },
        { start: 1, end: 3 },
        { start: 3, end: 4 },
        { start: 7, end: 10 },
        { start: 20, end: 20 },
      ]),
    ).toEqual([
      { start: 1, end: 4 },
      { start: 5, end: 10 },
    ]);
    expect(isFree([{ start: 10, end: 20 }], 20, 30)).toBe(true);
    expect(isFree([{ start: 10, end: 20 }], 19, 30)).toBe(false);
  });

  it('reads busy periods from the server', () => {
    expect(
      busyFromServer([
        { utcStart: '2026-10-12T08:00:00Z', utcEnd: '2026-10-12T09:00:00Z', busyStatus: 'confirmed' },
        { utcStart: '2026-10-12T08:30:00Z', utcEnd: '2026-10-12T10:00:00Z', busyStatus: 'tentative' },
      ]),
    ).toEqual([{ start: at('2026-10-12T08:00:00Z'), end: at('2026-10-12T10:00:00Z') }]);
  });

  it('counts only events that make the owner busy', () => {
    const base: CalendarEvent = {
      id: 'a',
      calendarIds: {},
      title: 'A',
      start: '2026-10-12T10:00:00',
      timeZone: WARSAW,
      duration: 'PT1H',
    };
    const events: CalendarEvent[] = [
      base,
      { ...base, id: 'free', freeBusyStatus: 'free', start: '2026-10-12T12:00:00' },
      { ...base, id: 'cancelled', status: 'cancelled', start: '2026-10-12T13:00:00' },
      {
        ...base,
        id: 'declined',
        start: '2026-10-12T14:00:00',
        participants: { me: { calendarAddress: 'mailto:jan@example.com', participationStatus: 'declined' } },
      },
      { ...base, id: 'task', '@type': 'Task' },
    ];
    const occurrences = expandEvents(
      events,
      new Date('2026-10-12T00:00:00Z'),
      new Date('2026-10-13T00:00:00Z'),
      WARSAW,
    );
    expect(busyFromOccurrences(occurrences, ['jan@example.com'])).toEqual([
      { start: at('2026-10-12T08:00:00Z'), end: at('2026-10-12T09:00:00Z') },
    ]);
  });
});

describe('free times', () => {
  const from = new Date('2026-10-11T22:00:00Z');
  const to = new Date('2026-10-12T22:00:00Z');

  it('gives the working periods of the days in the range', () => {
    const periods = workPeriods(hours, from, to);
    expect(periods).toEqual([{ start: at('2026-10-12T07:00:00Z'), end: at('2026-10-12T15:00:00Z') }]);
    expect(workPeriods(hours, new Date('2026-10-17T00:00:00Z'), new Date('2026-10-18T23:00:00Z'))).toEqual(
      [],
    );
  });

  it('offers slots that fit between busy periods', () => {
    const busy = [{ start: at('2026-10-12T08:00:00Z'), end: at('2026-10-12T09:00:00Z') }];
    const slots = freeSlots(busy, { from, to, minutes: 60, stepMinutes: 30, hours });
    expect(localTimes(slots)).toEqual([
      '09:00',
      '11:00',
      '11:30',
      '12:00',
      '12:30',
      '13:00',
      '13:30',
      '14:00',
      '14:30',
      '15:00',
      '15:30',
      '16:00',
    ]);
  });

  it('respects the earliest start', () => {
    const slots = freeSlots([], {
      from,
      to,
      minutes: 60,
      hours,
      notBefore: new Date('2026-10-12T10:10:00Z'),
    });
    expect(localTimes(slots)[0]).toBe('12:30');
  });

  it('looks for a time that suits everyone', () => {
    const alice = [{ start: at('2026-10-12T07:00:00Z'), end: at('2026-10-12T12:00:00Z') }];
    const bob = [{ start: at('2026-10-12T11:00:00Z'), end: at('2026-10-12T13:00:00Z') }];
    const slots = commonSlots([alice, bob], { from, to, minutes: 60, hours }, 3);
    expect(localTimes(slots)).toEqual(['15:00', '15:30', '16:00']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
