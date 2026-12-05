// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/reminders.test.ts
// Responsibility:   Implements reminders.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { remindersBetween } from './reminders.js';

const WARSAW = 'Europe/Warsaw';
const meeting: CalendarEvent = {
  id: 'm',
  calendarIds: {},
  title: 'Stand-up',
  start: '2026-10-12T09:00:00',
  timeZone: WARSAW,
  duration: 'PT1H',
  alerts: { a: { trigger: { offset: '-PT15M' } }, b: { trigger: { offset: 'PT0M', relativeTo: 'end' } } },
  locations: { l1: { name: 'Sala A' } },
};

describe('reminders', () => {
  it('fires before the start and after the end, as asked', () => {
    const found = remindersBetween(
      [meeting],
      new Date('2026-10-12T00:00:00Z'),
      new Date('2026-10-13T00:00:00Z'),
      WARSAW,
    );
    expect(found.map((reminder) => [reminder.at.toISOString(), reminder.key])).toEqual([
      ['2026-10-12T06:45:00.000Z', 'm||a'],
      ['2026-10-12T08:00:00.000Z', 'm||b'],
    ]);
    expect(found[0]).toMatchObject({ title: 'Stand-up', location: 'Sala A', isTask: false, eventId: 'm' });
    expect(found[0]?.subjectAt.toISOString()).toBe('2026-10-12T07:00:00.000Z');
  });

  it('leaves out reminders already past and those later than the range', () => {
    const none = remindersBetween(
      [meeting],
      new Date('2026-10-12T06:45:00Z'),
      new Date('2026-10-12T07:00:00Z'),
      WARSAW,
    );
    expect(none).toEqual([]);
  });

  it('reminds for every occurrence of a series', () => {
    const daily: CalendarEvent = {
      ...meeting,
      alerts: { a: { trigger: { offset: '-PT15M' } } },
      recurrenceRule: { frequency: 'daily' },
    };
    const found = remindersBetween(
      [daily],
      new Date('2026-10-12T00:00:00Z'),
      new Date('2026-10-14T12:00:00Z'),
      WARSAW,
    );
    expect(found.map((reminder) => reminder.at.toISOString())).toEqual([
      '2026-10-12T06:45:00.000Z',
      '2026-10-13T06:45:00.000Z',
      '2026-10-14T06:45:00.000Z',
    ]);
  });

  it('accepts alerts at an absolute time and ignores bad ones', () => {
    const absolute: CalendarEvent = {
      ...meeting,
      alerts: { a: { trigger: { when: '2026-10-11T18:00:00Z' } }, b: { trigger: { when: 'nie data' } } },
    };
    const found = remindersBetween(
      [absolute],
      new Date('2026-10-11T00:00:00Z'),
      new Date('2026-10-12T00:00:00Z'),
      WARSAW,
    );
    expect(found.map((reminder) => reminder.at.toISOString())).toEqual(['2026-10-11T18:00:00.000Z']);
  });

  it('reminds about open tasks relative to their due time', () => {
    const task: CalendarEvent = {
      id: 't',
      calendarIds: {},
      '@type': 'Task',
      title: 'Zadzwonić',
      due: '2026-10-12T12:00:00',
      timeZone: WARSAW,
      progress: 'needs-action',
      alerts: { a: { trigger: { offset: '-PT1H' } } },
    };
    const range: [Date, Date] = [new Date('2026-10-12T00:00:00Z'), new Date('2026-10-13T00:00:00Z')];
    expect(remindersBetween([task], ...range, WARSAW)[0]).toMatchObject({ isTask: true, key: 't||a' });
    expect(remindersBetween([{ ...task, progress: 'completed' }], ...range, WARSAW)).toEqual([]);
    const undated: CalendarEvent = {
      id: 'u',
      calendarIds: {},
      '@type': 'Task',
      title: 'Bez terminu',
      alerts: task.alerts ?? null,
    };
    expect(remindersBetween([undated], ...range, WARSAW)).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
