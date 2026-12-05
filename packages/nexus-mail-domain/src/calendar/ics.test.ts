// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/ics.test.ts
// Responsibility:   Implements ics.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { parseIcs, serializeIcs } from './ics.js';

const lines = (...rows: string[]) => rows.join('\r\n');

const MEETING = lines(
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'METHOD:REQUEST',
  'X-WR-CALNAME:Praca',
  'BEGIN:VEVENT',
  'UID:abc-1',
  'DTSTART;TZID=Europe/Warsaw:20261012T090000',
  'DTEND;TZID=Europe/Warsaw:20261012T103000',
  'SUMMARY:Spotkanie\\, projekt',
  'DESCRIPTION:Linia 1\\nLinia 2',
  'LOCATION:Sala A',
  'URL:https://meet.example.com/x',
  'RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=4',
  'EXDATE;TZID=Europe/Warsaw:20261019T090000',
  'ORGANIZER;CN="Anna Nowak":mailto:anna@example.com',
  'ATTENDEE;CN=Jan;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;ROLE=REQ-PARTICIPANT:mailto:jan@example.com',
  'ATTENDEE;CN=Sala;CUTYPE=ROOM;PARTSTAT=ACCEPTED:mailto:sala@example.com',
  'ATTENDEE;PARTSTAT=TENTATIVE;ROLE=OPT-PARTICIPANT:mailto:ola@example.com',
  'CATEGORIES:praca,zespół',
  'TRANSP:TRANSPARENT',
  'CLASS:CONFIDENTIAL',
  'PRIORITY:3',
  'SEQUENCE:2',
  'BEGIN:VALARM',
  'ACTION:DISPLAY',
  'TRIGGER:-PT15M',
  'END:VALARM',
  'BEGIN:VALARM',
  'ACTION:EMAIL',
  'TRIGGER;VALUE=DATE-TIME:20261012T060000Z',
  'END:VALARM',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:abc-1',
  'RECURRENCE-ID;TZID=Europe/Warsaw:20261026T090000',
  'DTSTART;TZID=Europe/Warsaw:20261026T110000',
  'DTEND;TZID=Europe/Warsaw:20261026T120000',
  'SUMMARY:Przesunięte',
  'END:VEVENT',
  'BEGIN:VTODO',
  'UID:t-1',
  'DUE;VALUE=DATE:20261015',
  'SUMMARY:Zadanie',
  'PRIORITY:1',
  'STATUS:IN-PROCESS',
  'PERCENT-COMPLETE:40',
  'RELATED-TO:parent-1',
  'END:VTODO',
  'END:VCALENDAR',
);

describe('reading iCalendar', () => {
  const document = parseIcs(MEETING, 'Europe/Warsaw');
  const [meeting, task] = document.objects;

  it('reads the header and the objects', () => {
    expect(document.method).toBe('REQUEST');
    expect(document.name).toBe('Praca');
    expect(document.objects.map((object) => object.kind)).toEqual(['event', 'task']);
  });

  it('reads times, text, place and links', () => {
    expect(meeting?.event).toMatchObject({
      title: 'Spotkanie, projekt',
      description: 'Linia 1\nLinia 2',
      start: '2026-10-12T09:00:00',
      timeZone: 'Europe/Warsaw',
      duration: 'PT1H30M',
      sequence: 2,
      priority: 3,
      privacy: 'secret',
      freeBusyStatus: 'free',
      locations: { l1: { name: 'Sala A' } },
      virtualLocations: { v1: { uri: 'https://meet.example.com/x' } },
      categories: { praca: true, zespół: true },
    });
  });

  it('reads people, their answers and the organizer', () => {
    const event = meeting?.event;
    expect(event?.organizerCalendarAddress).toBe('mailto:anna@example.com');
    expect(event?.participants?.['o']).toMatchObject({ name: 'Anna Nowak', roles: { owner: true } });
    expect(event?.participants?.['p1']).toMatchObject({
      calendarAddress: 'mailto:jan@example.com',
      participationStatus: 'needs-action',
      expectReply: true,
    });
    expect(event?.participants?.['p2']).toMatchObject({ kind: 'location', participationStatus: 'accepted' });
    expect(event?.participants?.['p3']).toMatchObject({
      roles: { optional: true },
      participationStatus: 'tentative',
    });
  });

  it('reads alerts of both kinds', () => {
    expect(meeting?.event.alerts?.['a1']).toEqual({
      trigger: { '@type': 'OffsetTrigger', offset: '-PT15M', relativeTo: 'start' },
      action: 'display',
    });
    expect(meeting?.event.alerts?.['a2']).toEqual({
      trigger: { '@type': 'AbsoluteTrigger', when: '2026-10-12T06:00:00Z' },
      action: 'email',
    });
  });

  it('folds the series, its removed dates and its changed occurrence into one object', () => {
    expect(meeting?.event.recurrenceRule).toEqual({ frequency: 'weekly', count: 4, byDay: [{ day: 'mo' }] });
    expect(meeting?.event.recurrenceOverrides?.['2026-10-19T09:00:00']).toEqual({ excluded: true });
    expect(meeting?.event.recurrenceOverrides?.['2026-10-26T09:00:00']).toMatchObject({
      title: 'Przesunięte',
      start: '2026-10-26T11:00:00',
      duration: 'PT1H',
    });
  });

  it('reads a task with its due date, progress and parent', () => {
    expect(task?.event).toMatchObject({
      '@type': 'Task',
      title: 'Zadanie',
      due: '2026-10-15T00:00:00',
      priority: 1,
      progress: 'in-process',
      percentComplete: 40,
      relatedTo: { 'parent-1': { relation: { parent: true } } },
    });
  });

  it('reads all-day, UTC and unknown-zone times', () => {
    const text = lines(
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:a',
      'DTSTART;VALUE=DATE:20261101',
      'SUMMARY:Święto',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:b',
      'DTSTART:20261101T100000Z',
      'DURATION:PT2H',
      'SUMMARY:UTC',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:c',
      'DTSTART;TZID=W. Europe Standard Time:20261101T100000',
      'DTEND;TZID=Nieznana strefa:20261101T110000',
      'SUMMARY:Windows',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:d',
      'DTSTART:20261101T100000',
      'SUMMARY:Pływające',
      'END:VEVENT',
      'END:VCALENDAR',
    );
    const [allDay, utc, windows, floating] = parseIcs(text, 'Europe/Warsaw').objects;
    expect(allDay?.event).toMatchObject({
      start: '2026-11-01T00:00:00',
      showWithoutTime: true,
      duration: 'P1D',
      timeZone: null,
    });
    expect(utc?.event).toMatchObject({ timeZone: 'UTC', duration: 'PT2H' });
    expect(windows?.event).toMatchObject({ timeZone: 'Europe/Berlin', duration: 'PT1H' });
    expect(floating?.event.timeZone).toBeNull();
  });

  it('answers an empty document for text that is not iCalendar and skips bad lines', () => {
    expect(parseIcs('nic')).toEqual({ method: null, name: null, objects: [] });
    const lenient = parseIcs(
      lines(
        'BEGIN:VCALENDAR',
        'zepsuta linia',
        'BEGIN:VEVENT',
        'DTSTART:xyz',
        'SUMMARY:A',
        'END:VEVENT',
        'END:VCALENDAR',
      ),
    );
    expect(lenient.objects[0]?.event.title).toBe('A');
    expect(lenient.objects[0]?.event).not.toHaveProperty('start');
  });

  it('unfolds long lines', () => {
    const folded = lines(
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'SUMMARY:Bardzo długi',
      ' tytuł',
      'END:VEVENT',
      'END:VCALENDAR',
    );
    expect(parseIcs(folded).objects[0]?.event.title).toBe('Bardzo długitytuł');
  });
});

describe('writing iCalendar', () => {
  const master: CalendarEvent = {
    id: 'e1',
    calendarIds: { c1: true },
    title: 'Spotkanie, ważne',
    description: 'Linia 1\nLinia 2',
    start: '2026-10-12T09:00:00',
    timeZone: 'Europe/Warsaw',
    duration: 'PT1H30M',
    locations: { l1: { name: 'Sala A' } },
    recurrenceRule: { frequency: 'weekly', count: 4, byDay: [{ day: 'mo' }] },
    recurrenceOverrides: {
      '2026-10-19T09:00:00': { excluded: true },
      '2026-10-26T09:00:00': { title: 'Przesunięte', start: '2026-10-26T11:00:00' },
    },
    organizerCalendarAddress: 'mailto:anna@example.com',
    participants: {
      o: { calendarAddress: 'mailto:anna@example.com', name: 'Anna', roles: { owner: true } },
      p1: {
        calendarAddress: 'mailto:jan@example.com',
        participationStatus: 'accepted',
        participationComment: 'Będę',
      },
    },
    alerts: {
      a1: { trigger: { offset: '-PT15M' } },
      a2: { trigger: { when: '2026-10-12T06:00:00Z' }, action: 'email' },
    },
    freeBusyStatus: 'free',
    privacy: 'private',
    priority: 5,
    categories: { praca: true },
    uid: 'uid-1',
  };
  const now = new Date('2026-10-01T08:00:00Z');
  const text = serializeIcs([master], { method: 'REQUEST', name: 'Praca', now });

  it('writes a valid envelope with CRLF line ends', () => {
    expect(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(text).toContain('METHOD:REQUEST');
    expect(text).toContain('X-WR-CALNAME:Praca');
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(text).toContain('DTSTAMP:20261001T080000Z');
  });

  it('escapes text, writes zones and the rule', () => {
    expect(text).toContain('SUMMARY:Spotkanie\\, ważne');
    expect(text).toContain('DESCRIPTION:Linia 1\\nLinia 2');
    expect(text).toContain('DTSTART;TZID=Europe/Warsaw:20261012T090000');
    expect(text).toContain('DTEND;TZID=Europe/Warsaw:20261012T103000');
    expect(text).toContain('RRULE:FREQ=WEEKLY;COUNT=4;BYDAY=MO');
    expect(text).toContain('EXDATE;TZID=Europe/Warsaw:20261019T090000');
    expect(text).toContain('TRANSP:TRANSPARENT');
    expect(text).toContain('CLASS:PRIVATE');
    expect(text).toContain('CATEGORIES:praca');
    expect(text).toContain('LOCATION:Sala A');
  });

  it('writes the people and the alerts', () => {
    expect(text).toContain('ORGANIZER;CN="Anna":mailto:anna@example.com');
    expect(text.replace(/\r\n /g, '')).toContain('PARTSTAT=ACCEPTED');
    expect(text).toContain('COMMENT:Będę');
    expect(text).toContain('TRIGGER:-PT15M');
    expect(text).toContain('TRIGGER;VALUE=DATE-TIME:20261012T060000Z');
    expect(text).toContain('ACTION:EMAIL');
  });

  it('writes a changed occurrence as its own component', () => {
    const components = text.split('BEGIN:VEVENT').length - 1;
    expect(components).toBe(2);
    expect(text).toContain('RECURRENCE-ID;TZID=Europe/Warsaw:20261026T090000');
    expect(text).toContain('SUMMARY:Przesunięte');
    expect(text).toContain('DTSTART;TZID=Europe/Warsaw:20261026T110000');
  });

  it('folds long lines at 75 bytes and the result reads back', () => {
    const long = serializeIcs(
      [{ ...master, title: 'ż'.repeat(80), recurrenceRule: null, recurrenceOverrides: null }],
      { now },
    );
    for (const line of long.split('\r\n'))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(parseIcs(long).objects[0]?.event.title).toBe('ż'.repeat(80));
  });

  it('round-trips an event through iCalendar', () => {
    const back = parseIcs(text, 'Europe/Warsaw').objects[0]?.event;
    expect(back).toMatchObject({
      title: master.title,
      start: master.start,
      timeZone: master.timeZone,
      duration: master.duration,
      recurrenceRule: master.recurrenceRule,
      uid: 'uid-1',
    });
    expect(back?.recurrenceOverrides?.['2026-10-19T09:00:00']).toEqual({ excluded: true });
  });

  it('writes all-day, UTC, floating events and tasks', () => {
    const base = { id: 'x', calendarIds: {}, title: 'T' };
    const out = serializeIcs(
      [
        { ...base, start: '2026-11-01T00:00:00', showWithoutTime: true, duration: 'P1D' },
        { ...base, id: 'y', start: '2026-11-01T10:00:00', timeZone: 'UTC', duration: 'PT1H' },
        { ...base, id: 'z', start: '2026-11-01T10:00:00', timeZone: null },
        {
          ...base,
          id: 't',
          '@type': 'Task',
          due: '2026-11-02T09:00:00',
          timeZone: 'Europe/Warsaw',
          progress: 'completed',
          percentComplete: 100,
          relatedTo: { 'p-1': { relation: { parent: true } } },
        },
      ],
      { now },
    );
    expect(out).toContain('DTSTART;VALUE=DATE:20261101');
    expect(out).toContain('DTEND;VALUE=DATE:20261102');
    expect(out).toContain('DTSTART:20261101T100000Z');
    expect(out).toContain('DTSTART:20261101T100000\r\n');
    expect(out).toContain('BEGIN:VTODO');
    expect(out).toContain('DUE;TZID=Europe/Warsaw:20261102T090000');
    expect(out).toContain('STATUS:COMPLETED');
    expect(out).toContain('PERCENT-COMPLETE:100');
    expect(out).toContain('RELATED-TO;RELTYPE=PARENT:p-1');
    expect(out).toContain('UID:x@nexus-mail');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
