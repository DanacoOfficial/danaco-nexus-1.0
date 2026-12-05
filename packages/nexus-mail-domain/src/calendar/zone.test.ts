// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/zone.test.ts
// Responsibility:   Implements zone.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  convertLocal,
  formatOffset,
  instantToLocal,
  isValidTimeZone,
  observesDaylightSaving,
  offsetMinutes,
  timeZoneChoices,
  zonedToInstant,
} from './zone.js';

describe('time zones', () => {
  it('knows the offset in winter and summer', () => {
    expect(offsetMinutes(new Date('2026-01-15T12:00:00Z'), 'Europe/Warsaw')).toBe(60);
    expect(offsetMinutes(new Date('2026-07-01T12:00:00Z'), 'Europe/Warsaw')).toBe(120);
    expect(offsetMinutes(Date.UTC(2026, 6, 1), 'America/New_York')).toBe(-240);
    expect(formatOffset(120)).toBe('+02:00');
    expect(formatOffset(-210)).toBe('-03:30');
  });

  it('reads a time that does not exist after the gap and an ambiguous one at its first occurrence', () => {
    expect(zonedToInstant('2026-03-29T02:30:00', 'Europe/Warsaw').toISOString()).toBe(
      '2026-03-29T01:30:00.000Z',
    );
    expect(zonedToInstant('2026-10-25T02:30:00', 'Europe/Warsaw').toISOString()).toBe(
      '2026-10-25T00:30:00.000Z',
    );
    expect(zonedToInstant('2026-10-25T03:30:00', 'Europe/Warsaw').toISOString()).toBe(
      '2026-10-25T02:30:00.000Z',
    );
  });

  it('reads floating time in the fallback zone', () => {
    expect(zonedToInstant('2026-07-01T10:00:00', null, 'Europe/Warsaw').toISOString()).toBe(
      '2026-07-01T08:00:00.000Z',
    );
    expect(zonedToInstant('2026-07-01T10:00:00', undefined).toISOString()).toBe('2026-07-01T10:00:00.000Z');
  });

  it('converts instants and wall-clock times between zones', () => {
    expect(instantToLocal(new Date('2026-10-25T01:30:00Z'), 'Europe/Warsaw')).toBe('2026-10-25T02:30:00');
    expect(convertLocal('2026-07-01T10:00:00', 'Europe/Warsaw', 'America/New_York')).toBe(
      '2026-07-01T04:00:00',
    );
    expect(convertLocal('2026-07-01T10:00:00', null, 'UTC')).toBe('2026-07-01T10:00:00');
  });

  it('validates zones and knows which ones change the clock', () => {
    expect(isValidTimeZone('Europe/Warsaw')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(observesDaylightSaving('Europe/Warsaw', 2026)).toBe(true);
    expect(observesDaylightSaving('Asia/Tokyo', 2026)).toBe(false);
    expect(timeZoneChoices()).toContain('Europe/Warsaw');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
