// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/local.test.ts
// Responsibility:   Implements local.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  addDaysLocal,
  addMinutesLocal,
  addMonthsLocal,
  dateOf,
  daysInMonth,
  diffDays,
  diffMinutes,
  durationMinutes,
  formatDuration,
  isLocal,
  parseLocal,
  startOfDayLocal,
  startOfWeekLocal,
  timeOf,
  weekdayOf,
  withDate,
} from './local.js';

describe('local date-times', () => {
  it('reads and rejects wall-clock text', () => {
    expect(parseLocal('2026-10-12T09:30:15')).toEqual({
      year: 2026,
      month: 10,
      day: 12,
      hour: 9,
      minute: 30,
      second: 15,
    });
    expect(parseLocal('2026-10-12').hour).toBe(0);
    expect(() => parseLocal('jutro')).toThrow(RangeError);
    expect(isLocal('2026-10-12T09:30')).toBe(true);
    expect(isLocal('12.10.2026')).toBe(false);
  });

  it('adds minutes, days and months on the wall clock', () => {
    expect(addMinutesLocal('2026-10-12T23:30:00', 45)).toBe('2026-10-13T00:15:00');
    expect(addDaysLocal('2026-12-31T08:00:00', 1)).toBe('2027-01-01T08:00:00');
    expect(addDaysLocal('2026-03-01T08:00:00', -1)).toBe('2026-02-28T08:00:00');
    expect(addMonthsLocal('2026-01-31T10:00:00', 1)).toBe('2026-02-28T10:00:00');
    expect(addMonthsLocal('2026-11-15T10:00:00', 3)).toBe('2027-02-15T10:00:00');
    expect(addMonthsLocal('2026-01-15T10:00:00', -2)).toBe('2025-11-15T10:00:00');
    expect(daysInMonth(2028, 2)).toBe(29);
  });

  it('finds weekdays, week starts and differences', () => {
    expect(weekdayOf('2026-10-12T00:00:00')).toBe(1);
    expect(startOfWeekLocal('2026-10-14T13:00:00', 1)).toBe('2026-10-12T00:00:00');
    expect(startOfWeekLocal('2026-10-14T13:00:00', 0)).toBe('2026-10-11T00:00:00');
    expect(diffMinutes('2026-10-12T10:30:00', '2026-10-12T09:00:00')).toBe(90);
    expect(diffDays('2026-10-14T23:00:00', '2026-10-12T01:00:00')).toBe(2);
  });

  it('cuts date and time parts', () => {
    expect(dateOf('2026-10-12T09:30:00')).toBe('2026-10-12');
    expect(timeOf('2026-10-12T09:30:00')).toBe('09:30');
    expect(withDate('2026-10-12T09:30:00', '2026-11-01')).toBe('2026-11-01T09:30:00');
    expect(startOfDayLocal('2026-10-12T09:30:00')).toBe('2026-10-12T00:00:00');
  });
});

describe('durations', () => {
  it('reads ISO 8601 durations in minutes', () => {
    expect(durationMinutes('PT1H30M')).toBe(90);
    expect(durationMinutes('P1D')).toBe(1_440);
    expect(durationMinutes('P1W')).toBe(10_080);
    expect(durationMinutes('PT45S')).toBe(1);
    expect(durationMinutes('-PT15M')).toBe(-15);
    expect(durationMinutes('bzdura')).toBe(0);
    expect(durationMinutes(undefined)).toBe(0);
  });

  it('writes minutes as a duration', () => {
    expect(formatDuration(90)).toBe('PT1H30M');
    expect(formatDuration(1_440)).toBe('P1D');
    expect(formatDuration(1_500)).toBe('P1DT1H');
    expect(formatDuration(-15)).toBe('-PT15M');
    expect(formatDuration(0)).toBe('PT0M');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
