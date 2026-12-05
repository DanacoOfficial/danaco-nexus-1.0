// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/rrule.test.ts
// Responsibility:   Implements rrule.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { formatRrule, parseRrule, presetRule, repeatPreset } from './rrule.js';

describe('RRULE', () => {
  it('reads the parts of a rule', () => {
    expect(parseRrule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR;COUNT=10;WKST=SU')).toEqual({
      frequency: 'weekly',
      interval: 2,
      count: 10,
      byDay: [{ day: 'mo' }, { day: 'fr' }],
      firstDayOfWeek: 'su',
    });
    expect(parseRrule('FREQ=MONTHLY;BYDAY=-1FR;BYSETPOS=-1;BYMONTH=1,6;BYMONTHDAY=1,-1')).toEqual({
      frequency: 'monthly',
      byDay: [{ day: 'fr', nthOfPeriod: -1 }],
      bySetPosition: [-1],
      byMonth: ['1', '6'],
      byMonthDay: [1, -1],
    });
    expect(parseRrule('FREQ=DAILY;UNTIL=20261231T235959Z')).toEqual({
      frequency: 'daily',
      until: '2026-12-31T23:59:59Z',
    });
    expect(parseRrule('FREQ=YEARLY;UNTIL=20261231')).toEqual({ frequency: 'yearly', until: '2026-12-31' });
  });

  it('refuses rules it cannot handle and ignores bad parts', () => {
    expect(parseRrule('FREQ=HOURLY')).toBeNull();
    expect(parseRrule('BYDAY=MO')).toBeNull();
    expect(parseRrule('FREQ=DAILY;INTERVAL=x;COUNT=-3;BYDAY=XX,2TU')).toEqual({
      frequency: 'daily',
      byDay: [{ day: 'tu', nthOfPeriod: 2 }],
    });
  });

  it('writes a rule back', () => {
    const text = 'FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=MO,FR;BYSETPOS=1;WKST=MO';
    expect(formatRrule(parseRrule(text) ?? { frequency: 'daily' })).toBe(text);
    expect(
      formatRrule({
        frequency: 'monthly',
        byDay: [{ day: 'fr', nthOfPeriod: -1 }],
        byMonthDay: [1],
        byMonth: ['2'],
      }),
    ).toBe('FREQ=MONTHLY;BYDAY=-1FR;BYMONTHDAY=1;BYMONTH=2');
    expect(formatRrule({ frequency: 'daily', until: '2026-12-31T23:59:59' })).toBe(
      'FREQ=DAILY;UNTIL=20261231T235959',
    );
    expect(formatRrule({ frequency: 'daily', until: '2026-12-31T23:59:59Z' })).toBe(
      'FREQ=DAILY;UNTIL=20261231T235959Z',
    );
  });
});

describe('repeat choices', () => {
  const monday = '2026-10-12T09:00:00';

  it('names the common choices and falls back to custom', () => {
    expect(repeatPreset(null, monday)).toBe('none');
    expect(repeatPreset({ frequency: 'daily' }, monday)).toBe('daily');
    expect(repeatPreset({ frequency: 'weekly' }, monday)).toBe('weekly');
    expect(repeatPreset({ frequency: 'weekly', byDay: [{ day: 'mo' }] }, monday)).toBe('weekly');
    expect(repeatPreset({ frequency: 'weekly', byDay: [{ day: 'tu' }] }, monday)).toBe('custom');
    expect(repeatPreset(presetRule('weekdays'), monday)).toBe('weekdays');
    expect(repeatPreset({ frequency: 'monthly' }, monday)).toBe('monthly');
    expect(repeatPreset({ frequency: 'yearly' }, monday)).toBe('yearly');
    expect(repeatPreset({ frequency: 'daily', interval: 2 }, monday)).toBe('custom');
    expect(repeatPreset({ frequency: 'daily', count: 3 }, monday)).toBe('custom');
    expect(repeatPreset({ frequency: 'monthly', byDay: [{ day: 'mo', nthOfPeriod: 2 }] }, monday)).toBe(
      'custom',
    );
  });

  it('builds the rule of a choice', () => {
    expect(presetRule('none')).toBeNull();
    expect(presetRule('daily')).toEqual({ frequency: 'daily' });
    expect(presetRule('weekly')).toEqual({ frequency: 'weekly' });
    expect(presetRule('monthly')).toEqual({ frequency: 'monthly' });
    expect(presetRule('yearly')).toEqual({ frequency: 'yearly' });
    expect(presetRule('weekdays')?.byDay).toHaveLength(5);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
