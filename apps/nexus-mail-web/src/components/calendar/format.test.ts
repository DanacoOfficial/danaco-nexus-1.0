// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/format.test.ts
// Responsibility:   Implements format.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  calendarColor,
  clockLabel,
  dateOfDay,
  dayLabel,
  minuteLabel,
  monthLabel,
  rangeTitle,
} from './format';

describe('calendar formats', () => {
  it('maps colours: palette names, hex values, and grey for the rest', () => {
    expect(calendarColor('blue')).toBe('#0078d4');
    expect(calendarColor('#ABCDEF')).toBe('#ABCDEF');
    expect(calendarColor('mauve')).toBe('#69797e');
    expect(calendarColor(null)).toBe('#69797e');
    expect(calendarColor(undefined)).toBe('#69797e');
  });

  it('writes days in the language and keeps the calendar day whatever the zone of the screen', () => {
    expect(dateOfDay('2026-10-13').toISOString()).toBe('2026-10-13T12:00:00.000Z');
    expect(dayLabel('2026-10-13', 'pl-PL', 'long')).toBe('wtorek, 13 października 2026');
    expect(dayLabel('2026-10-13', 'en-US', 'long')).toBe('Tuesday, October 13, 2026');
    expect(dayLabel('2026-10-13', 'pl-PL', 'number')).toBe('13');
    expect(dayLabel('2026-10-13', 'pl-PL', 'weekday')).toBe('wt.');
    expect(dayLabel('2026-10-13', 'pl-PL', 'short')).toContain('13');
    expect(monthLabel('2026-10-13', 'pl-PL')).toBe('październik 2026');
  });

  it('writes clock times for both clocks', () => {
    expect(clockLabel('2026-10-13T09:05:00', 'pl-PL')).toBe('09:05');
    expect(clockLabel('2026-10-13T15:30:00', 'en-US')).toMatch(/^03:30\sPM$/);
    expect(minuteLabel(570, 'pl-PL')).toBe('09:30');
  });

  it('titles a view by its range', () => {
    expect(rangeTitle('day', ['2026-10-13'], 'pl-PL')).toBe('wtorek, 13 października 2026');
    expect(rangeTitle('week', ['2026-10-12', '2026-10-13', '2026-10-18'], 'pl-PL')).toBe('12 paź – 18 paź');
    expect(
      rangeTitle(
        'month',
        [
          '2026-09-28',
          ...Array.from({ length: 33 }, (_, index) => `2026-10-${String(index + 1).padStart(2, '0')}`).slice(
            0,
            31,
          ),
        ],
        'pl-PL',
      ),
    ).toBe('październik 2026');
    expect(rangeTitle('agenda', [], 'pl-PL')).toBe('');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
