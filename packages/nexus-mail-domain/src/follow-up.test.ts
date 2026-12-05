// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/follow-up.test.ts
// Responsibility:   Implements follow-up.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  dueDates,
  dueKeyword,
  isOverdue,
  localDate,
  snoozeChoices,
  snoozeKeyword,
  snoozeUntil,
} from './follow-up.js';

describe('follow-up dates', () => {
  it('writes a due date as a keyword and reads the earliest first', () => {
    expect(dueKeyword('2026-10-15')).toBe('$due-2026-10-15');
    expect(() => dueKeyword('jutro')).toThrow(RangeError);
    expect(
      dueDates({ '$due-2026-11-01': true, '$due-2026-10-15': true, '$due-bad': true, $seen: true }),
    ).toEqual(['2026-10-15', '2026-11-01']);
    expect(dueDates({})).toEqual([]);
  });

  it('calls a date overdue only before today', () => {
    expect(isOverdue('2026-10-10', '2026-10-11')).toBe(true);
    expect(isOverdue('2026-10-11', '2026-10-11')).toBe(false);
    expect(localDate(new Date(2026, 9, 5, 23, 30))).toBe('2026-10-05');
  });
});

describe('snooze', () => {
  it('stores the wake-up time to the minute in UTC and reads it back', () => {
    const at = new Date('2026-10-12T06:00:00Z');
    expect(snoozeKeyword(at)).toBe('$snooze-20261012T0600Z');
    expect(snoozeUntil({ '$snooze-20261012T0600Z': true })?.toISOString()).toBe(at.toISOString());
    expect(snoozeUntil({ '$snooze-nonsense': true, $seen: true })).toBeNull();
    expect(
      snoozeUntil({ '$snooze-20261013T0600Z': true, '$snooze-20261012T0600Z': true })?.toISOString(),
    ).toBe(at.toISOString());
  });

  it('offers this evening only before five, and a weekend only on weekdays', () => {
    const monday = new Date(2026, 9, 12, 10, 0);
    const choices = snoozeChoices(monday);
    expect(choices.map((choice) => choice.id)).toEqual(['later', 'tomorrow', 'weekend', 'nextWeek']);
    expect(choices[0]?.at.getHours()).toBe(18);
    expect(choices[1]?.at.getDate()).toBe(13);
    expect(choices[2]?.at.getDay()).toBe(6);
    expect(choices[3]?.at.getDay()).toBe(1);
    expect(choices[3]?.at.getDate()).toBe(19);

    const saturdayNight = snoozeChoices(new Date(2026, 9, 17, 20, 0));
    expect(saturdayNight.map((choice) => choice.id)).toEqual(['tomorrow', 'nextWeek']);
    expect(saturdayNight[1]?.at.getDate()).toBe(19);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
