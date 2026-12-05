// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/ics.test.ts
// Responsibility:   Implements ics.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { isoDuration, parseIcs, toEventInput } from './ics.js';

const invitation = [
  'BEGIN:VCALENDAR',
  'METHOD:REQUEST',
  'BEGIN:VEVENT',
  'UID:abc-123',
  'DTSTART;TZID=Europe/Warsaw:20261012T090000',
  'DTEND;TZID=Europe/Warsaw:20261012T103000',
  'SUMMARY:Planowanie\\, kwartał 4',
  'DESCRIPTION:Pierwszy wiersz\\nDrugi wiersz',
  ' z zawinięciem',
  'LOCATION:Sala 2',
  'ORGANIZER;CN=Anna:mailto:anna@x.pl',
  'ATTENDEE;CN="Jan K.";PARTSTAT=ACCEPTED:mailto:jan@x.pl',
  'ATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:ola@x.pl',
  'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=5',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

describe('parseIcs', () => {
  it('reads an invitation', () => {
    const [event] = parseIcs(invitation);
    expect(event).toMatchObject({
      uid: 'abc-123',
      summary: 'Planowanie, kwartał 4',
      description: 'Pierwszy wiersz\nDrugi wierszz zawinięciem',
      location: 'Sala 2',
      start: '2026-10-12T09:00:00',
      allDay: false,
      timeZone: 'Europe/Warsaw',
      duration: 'PT1H30M',
      organizer: { email: 'anna@x.pl', name: 'Anna' },
      method: 'REQUEST',
      recurrence: { frequency: 'weekly', interval: 2, count: 5, until: null },
    });
    expect(event?.attendees).toEqual([
      { email: 'jan@x.pl', name: 'Jan K.', status: 'accepted' },
      { email: 'ola@x.pl', name: null, status: 'needs-action' },
    ]);
  });

  it('reads UTC times, floating times and all-day events', () => {
    const [utc, floating, allDay] = parseIcs(
      [
        'BEGIN:VEVENT\nDTSTART:20261012T090000Z\nDTEND:20261012T100000Z\nEND:VEVENT',
        'BEGIN:VEVENT\nDTSTART:20261012T090000\nDURATION:PT45M\nEND:VEVENT',
        'BEGIN:VEVENT\nDTSTART;VALUE=DATE:20261012\nDTEND;VALUE=DATE:20261014\nRRULE:FREQ=YEARLY;UNTIL=20301012\nEND:VEVENT',
      ].join('\n'),
    );
    expect(utc).toMatchObject({
      timeZone: 'UTC',
      duration: 'PT1H',
      start: '2026-10-12T09:00:00',
      method: null,
    });
    expect(floating).toMatchObject({ timeZone: null, duration: 'PT45M' });
    expect(allDay).toMatchObject({ allDay: true, start: '2026-10-12', duration: 'P2D' });
    expect(allDay?.recurrence?.until).toBe('2030-10-12T00:00:00');
  });

  it('defaults missing ends and skips what cannot be shown', () => {
    const events = parseIcs(
      [
        'BEGIN:VEVENT\nDTSTART:20261012T090000\nEND:VEVENT',
        'BEGIN:VEVENT\nDTSTART;VALUE=DATE:20261012\nEND:VEVENT',
        'BEGIN:VEVENT\nSUMMARY:bez początku\nEND:VEVENT',
        'BEGIN:VEVENT\nDTSTART:zle\nEND:VEVENT',
        'nie jest właściwością',
        'BEGIN:VEVENT\nDTSTART:20261012T090000\nRRULE:INTERVAL=2\nEND:VEVENT',
      ].join('\n'),
    );
    expect(events.map((event) => event.duration)).toEqual(['PT0S', 'P1D', 'PT0S']);
    expect(events[2]?.recurrence).toBeNull();
  });
});

describe('isoDuration', () => {
  it('writes days, hours, minutes and seconds', () => {
    expect(isoDuration(0)).toBe('PT0S');
    expect(isoDuration(90_061_000)).toBe('P1DT1H1M1S');
    expect(isoDuration(-5)).toBe('PT0S');
    expect(isoDuration(3_600_000)).toBe('PT1H');
  });
});

describe('toEventInput', () => {
  it('maps an invitation to JSCalendar', () => {
    const [event] = parseIcs(invitation);
    expect(toEventInput(event!, 'cal1')).toEqual({
      calendarIds: { cal1: true },
      '@type': 'Event',
      title: 'Planowanie, kwartał 4',
      description: 'Pierwszy wiersz\nDrugi wierszz zawinięciem',
      start: '2026-10-12T09:00:00',
      timeZone: 'Europe/Warsaw',
      duration: 'PT1H30M',
      locations: { l1: { name: 'Sala 2' } },
      participants: {
        p1: {
          '@type': 'Participant',
          name: 'Jan K.',
          calendarAddress: 'mailto:jan@x.pl',
          roles: { attendee: true },
          participationStatus: 'accepted',
        },
        p2: {
          '@type': 'Participant',
          calendarAddress: 'mailto:ola@x.pl',
          roles: { attendee: true },
          participationStatus: 'needs-action',
        },
      },
      organizerCalendarAddress: 'mailto:anna@x.pl',
      uid: 'abc-123',
      recurrenceRule: { '@type': 'RecurrenceRule', frequency: 'weekly', interval: 2, count: 5 },
    });
  });

  it('marks all-day events and keeps a rule that ends at a date', () => {
    const [event] = parseIcs(
      'BEGIN:VEVENT\nDTSTART;VALUE=DATE:20261012\nRRULE:FREQ=DAILY;UNTIL=20261020\nEND:VEVENT',
    );
    expect(toEventInput(event!, 'c')).toMatchObject({
      start: '2026-10-12T00:00:00',
      timeZone: null,
      showWithoutTime: true,
      recurrenceRule: { frequency: 'daily', until: '2026-10-20T00:00:00' },
    });
  });

  it('maps unknown participation to needs-action', () => {
    const [event] = parseIcs(
      'BEGIN:VEVENT\nDTSTART:20261012T090000\nATTENDEE;PARTSTAT=WEIRD:mailto:a@x.pl\nEND:VEVENT',
    );
    expect(toEventInput(event!, 'c').participants?.['p1']?.participationStatus).toBe('needs-action');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
