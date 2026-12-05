// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/calendar.test.ts
// Responsibility:   Implements calendar.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  durationSeconds,
  EventFormError,
  eventFromForm,
  eventInterval,
  eventsOnDay,
  formFromEvent,
  localToDate,
  monthRange,
  ownParticipation,
  sameDay,
  toLocalString,
  weekRange,
} from './calendar.js';

describe('durationSeconds', () => {
  it('reads weeks, days, hours, minutes and seconds', () => {
    expect(durationSeconds('PT1H30M')).toBe(5400);
    expect(durationSeconds('P1DT2S')).toBe(86402);
    expect(durationSeconds('P2W')).toBe(1_209_600);
    expect(durationSeconds('PT0S')).toBe(0);
  });

  it('is zero for text that is not a duration', () => {
    expect(durationSeconds('abc')).toBe(0);
    expect(durationSeconds(undefined)).toBe(0);
  });
});

describe('localToDate', () => {
  it('converts a wall clock time of a zone, summer and winter', () => {
    expect(localToDate('2026-07-01T12:00:00', 'Europe/Warsaw').toISOString()).toBe(
      '2026-07-01T10:00:00.000Z',
    );
    expect(localToDate('2026-01-01T12:00:00', 'Europe/Warsaw').toISOString()).toBe(
      '2026-01-01T11:00:00.000Z',
    );
    expect(localToDate('2026-01-01T12:00:00', 'UTC').toISOString()).toBe('2026-01-01T12:00:00.000Z');
  });

  it('keeps floating times and dates in the device zone', () => {
    const floating = localToDate('2026-03-05T08:30:00', null);
    expect([
      floating.getFullYear(),
      floating.getMonth(),
      floating.getDate(),
      floating.getHours(),
      floating.getMinutes(),
    ]).toEqual([2026, 2, 5, 8, 30]);
    expect(localToDate('2026-03-05', null).getHours()).toBe(0);
  });
});

describe('eventInterval', () => {
  it('adds the duration to the start', () => {
    const interval = eventInterval({ start: '2026-01-01T12:00:00', timeZone: 'UTC', duration: 'PT1H' });
    expect(interval?.end.toISOString()).toBe('2026-01-01T13:00:00.000Z');
    expect(interval?.allDay).toBe(false);
  });

  it('marks all-day events and has no interval without a start', () => {
    expect(
      eventInterval({ start: '2026-01-01T00:00:00', duration: 'P2D', showWithoutTime: true })?.allDay,
    ).toBe(true);
    expect(eventInterval({})).toBeNull();
  });
});

describe('calendar ranges', () => {
  it('widens a month to whole weeks starting on Monday', () => {
    const { from, to } = monthRange(new Date(2026, 9, 15), 1);
    expect(toLocalString(from)).toBe('2026-09-28T00:00:00');
    expect(toLocalString(to)).toBe('2026-11-02T00:00:00');
  });

  it('handles weeks starting on Sunday and months that begin on the first day of the week', () => {
    const { from, to } = monthRange(new Date(2026, 1, 10), 0);
    expect(toLocalString(from)).toBe('2026-02-01T00:00:00');
    expect(toLocalString(to)).toBe('2026-03-01T00:00:00');
  });

  it('gives the week of a day', () => {
    const { from, to } = weekRange(new Date(2026, 9, 14), 1);
    expect(toLocalString(from)).toBe('2026-10-12T00:00:00');
    expect(toLocalString(to)).toBe('2026-10-19T00:00:00');
  });

  it('compares days', () => {
    expect(sameDay(new Date(2026, 0, 1, 1), new Date(2026, 0, 1, 23))).toBe(true);
    expect(sameDay(new Date(2026, 0, 1), new Date(2026, 0, 2))).toBe(false);
  });

  it('lists the events touching a day in start order', () => {
    const at = (day: number, hour: number, length = 1, allDay = false) => ({
      interval: { start: new Date(2026, 9, day, hour), end: new Date(2026, 9, day, hour + length), allDay },
    });
    const events = [
      at(12, 15),
      at(11, 22, 4),
      at(12, 9),
      at(13, 9),
      { interval: { start: new Date(2026, 9, 12), end: new Date(2026, 9, 12), allDay: false } },
    ];
    expect(
      eventsOnDay(events, new Date(2026, 9, 12)).map((event) => event.interval.start.getHours()),
    ).toEqual([22, 0, 9, 15]);
  });
});

describe('eventFromForm', () => {
  const form = {
    title: ' Spotkanie ',
    start: '2026-10-12T09:00',
    end: '2026-10-12T10:30',
    allDay: false,
    location: 'Sala 2',
    description: 'Omówienie planu',
    guests: [' anna@x.pl ', ''],
    repeat: 'weekly' as const,
  };

  it('builds a timed event with guests and a repeat rule', () => {
    expect(eventFromForm(form, 'cal', 'Europe/Warsaw')).toEqual({
      calendarIds: { cal: true },
      '@type': 'Event',
      title: 'Spotkanie',
      description: 'Omówienie planu',
      start: '2026-10-12T09:00:00',
      timeZone: 'Europe/Warsaw',
      duration: 'PT1H30M',
      locations: { l1: { name: 'Sala 2' } },
      participants: {
        g1: {
          '@type': 'Participant',
          calendarAddress: 'mailto:anna@x.pl',
          roles: { attendee: true },
          participationStatus: 'needs-action',
          expectReply: true,
        },
      },
      recurrenceRule: { '@type': 'RecurrenceRule', frequency: 'weekly' },
    });
  });

  it('counts the last day of an all-day event as part of it', () => {
    const event = eventFromForm(
      {
        ...form,
        allDay: true,
        start: '2026-10-12',
        end: '2026-10-13',
        location: '',
        description: '',
        guests: [],
        repeat: 'none',
      },
      'cal',
      'UTC',
    );
    expect(event).toMatchObject({
      start: '2026-10-12T00:00:00',
      timeZone: null,
      duration: 'P2D',
      showWithoutTime: true,
    });
    expect(event).not.toHaveProperty('participants');
    expect(event).not.toHaveProperty('recurrenceRule');
  });

  it('keeps seconds that are already there and writes zero length', () => {
    expect(
      eventFromForm({ ...form, start: '2026-10-12T09:00:15', end: '2026-10-12T09:00:15' }, 'c', 'UTC'),
    ).toMatchObject({
      start: '2026-10-12T09:00:15',
      duration: 'PT0S',
    });
  });

  it('refuses an event that ends before it starts or has no valid dates', () => {
    expect(() => eventFromForm({ ...form, end: '2026-10-12T08:00' }, 'c', 'UTC')).toThrow(EventFormError);
    expect(() => eventFromForm({ ...form, start: 'zle' }, 'c', 'UTC')).toThrow(EventFormError);
  });
});

describe('ownParticipation', () => {
  it('finds the own entry by address, ignoring case', () => {
    const event = {
      participants: {
        a: { calendarAddress: 'mailto:Jan@X.pl', participationStatus: 'accepted' as const },
        b: { calendarAddress: 'mailto:ola@x.pl' },
      },
    };
    expect(ownParticipation(event, 'jan@x.pl')).toEqual({ id: 'a', status: 'accepted' });
    expect(ownParticipation(event, 'ola@x.pl')).toEqual({ id: 'b', status: 'needs-action' });
    expect(ownParticipation(event, 'inny@x.pl')).toBeNull();
    expect(ownParticipation({}, 'jan@x.pl')).toBeNull();
  });
});

describe('formFromEvent', () => {
  it('shows a timed event in the device zone with its guests and place', () => {
    const form = formFromEvent({
      id: 'e1',
      calendarIds: {},
      title: 'Spotkanie',
      description: 'Plan',
      start: '2026-10-12T09:00:00',
      timeZone: null,
      duration: 'PT1H30M',
      locations: { l: { name: 'Sala 2' } },
      participants: {
        a: { calendarAddress: 'mailto:anna@x.pl', roles: { attendee: true } },
        o: { calendarAddress: 'mailto:ja@x.pl', roles: { owner: true } },
      },
      recurrenceRule: { frequency: 'weekly' },
    });
    expect(form).toEqual({
      title: 'Spotkanie',
      start: '2026-10-12T09:00',
      end: '2026-10-12T10:30',
      allDay: false,
      location: 'Sala 2',
      description: 'Plan',
      guests: ['anna@x.pl'],
      repeat: 'weekly',
    });
  });

  it('ends an all-day event on its last day', () => {
    expect(
      formFromEvent({
        id: 'e',
        calendarIds: {},
        title: 'Urlop',
        start: '2026-10-12T00:00:00',
        duration: 'P2D',
        showWithoutTime: true,
      }),
    ).toMatchObject({
      start: '2026-10-12',
      end: '2026-10-13',
      allDay: true,
      repeat: 'none',
    });
    expect(
      formFromEvent({
        id: 'e',
        calendarIds: {},
        title: 'Jeden',
        start: '2026-10-12T00:00:00',
        duration: 'PT0S',
        showWithoutTime: true,
      })?.end,
    ).toBe('2026-10-12');
  });

  it('has no form for an object without a start', () => {
    expect(formFromEvent({ id: 'e', calendarIds: {}, title: 'Zadanie' })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
