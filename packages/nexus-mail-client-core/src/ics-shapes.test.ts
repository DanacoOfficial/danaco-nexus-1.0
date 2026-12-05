// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/ics-shapes.test.ts
// Responsibility:   Implements ics-shapes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { isoDuration, parseIcs } from './ics.js';

const event = (...rows: string[]) => parseIcs(['BEGIN:VEVENT', ...rows, 'END:VEVENT'].join('\r\n'));

describe('isoDuration', () => {
  it.each([
    [0, 'PT0S'],
    [-5_000, 'PT0S'],
    [45_000, 'PT45S'],
    [3_600_000, 'PT1H'],
    [172_800_000, 'P2D'],
    [90_061_000, 'P1DT1H1M1S'],
  ])('writes %i milliseconds as %s', (milliseconds, expected) => {
    expect(isoDuration(milliseconds)).toBe(expected);
  });
});

describe('reading a bare event', () => {
  it('gives an event without an end a length of zero', () => {
    const [parsed] = event('UID:x1', 'DTSTART:20261012T090000Z', 'SUMMARY:Bez końca');
    expect(parsed).toMatchObject({ uid: 'x1', summary: 'Bez końca', duration: 'PT0S', allDay: false });
  });

  it('gives an all-day event without an end the length of a day', () => {
    const [parsed] = event('DTSTART;VALUE=DATE:20261101', 'SUMMARY:Święto');
    expect(parsed).toMatchObject({ allDay: true, start: '2026-11-01', duration: 'P1D' });
  });

  it('names an organizer without a name by the address only', () => {
    const [parsed] = event('DTSTART:20261012T090000Z', 'SUMMARY:A', 'ORGANIZER:mailto:szef@example.com');
    expect(parsed?.organizer).toEqual({ email: 'szef@example.com', name: null });
  });

  it('keeps the name of an organizer who has one and lists the guests apart from the organizer', () => {
    const [parsed] = event(
      'DTSTART:20261012T090000Z',
      'SUMMARY:A',
      'ORGANIZER;CN=Szef:mailto:szef@example.com',
      'ATTENDEE;CN=Jan;PARTSTAT=ACCEPTED:mailto:jan@example.com',
    );
    expect(parsed?.organizer).toEqual({ email: 'szef@example.com', name: 'Szef' });
    expect(parsed?.attendees).toEqual([{ email: 'jan@example.com', name: 'Jan', status: 'accepted' }]);
  });

  it('turns an end date of a series into a date and time and keeps an end that already has one', () => {
    const [dayEnd] = event('DTSTART:20261012T090000Z', 'SUMMARY:A', 'RRULE:FREQ=DAILY;UNTIL=20261020');
    expect(dayEnd?.recurrence).toEqual({
      frequency: 'daily',
      interval: null,
      count: null,
      until: '2026-10-20T00:00:00',
    });
    const [timeEnd] = event(
      'DTSTART:20261012T090000Z',
      'SUMMARY:B',
      'RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=20261201T100000Z',
    );
    expect(timeEnd?.recurrence).toMatchObject({ frequency: 'weekly', interval: 2 });
    expect(timeEnd?.recurrence?.until).toMatch(/^2026-12-01T10:00:00/);
    const [endless] = event('DTSTART:20261012T090000Z', 'SUMMARY:C', 'RRULE:FREQ=MONTHLY;COUNT=3');
    expect(endless?.recurrence).toEqual({ frequency: 'monthly', interval: null, count: 3, until: null });
  });

  it('leaves out an object that is not an event or has no start', () => {
    const text = [
      'BEGIN:VCALENDAR',
      'BEGIN:VTODO',
      'SUMMARY:Zadanie',
      'END:VTODO',
      'BEGIN:VEVENT',
      'SUMMARY:Bez początku',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    expect(parseIcs(text)).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
