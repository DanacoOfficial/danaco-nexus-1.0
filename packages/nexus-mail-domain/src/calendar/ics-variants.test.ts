// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/ics-variants.test.ts
// Responsibility:   Implements ics-variants.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { parseIcs, serializeIcs } from './ics.js';

const lines = (...rows: string[]) => rows.join('\r\n');
const calendar = (...rows: string[]) => lines('BEGIN:VCALENDAR', ...rows, 'END:VCALENDAR');
const parseObjects = (...rows: string[]) => parseIcs(calendar(...rows), 'Europe/Warsaw').objects;
const eventOf = (...rows: string[]) => parseObjects('BEGIN:VEVENT', ...rows, 'END:VEVENT')[0]?.event;
const taskOf = (...rows: string[]) => parseObjects('BEGIN:VTODO', ...rows, 'END:VTODO')[0]?.event;
const unfolded = (text: string) => text.replace(/\r\n /g, '');

describe('reading less common iCalendar input', () => {
  it('ignores a parameter without a value and keeps the property', () => {
    expect(eventOf('SUMMARY;X-FLAG:Spotkanie')?.title).toBe('Spotkanie');
  });

  it('gives an event without a summary an empty title', () => {
    expect(eventOf('UID:x')?.title).toBe('');
  });

  it('reads the length of an all-day event over several days', () => {
    const event = eventOf('SUMMARY:Urlop', 'DTSTART;VALUE=DATE:20261012', 'DTEND;VALUE=DATE:20261014');
    expect(event).toMatchObject({ start: '2026-10-12T00:00:00', showWithoutTime: true, duration: 'P2D' });
  });

  it('reads an end without a zone in the zone of the start', () => {
    const event = eventOf('SUMMARY:A', 'DTSTART;TZID=Europe/Warsaw:20261012T090000', 'DTEND:20261012T113000');
    expect(event?.duration).toBe('PT2H30M');
  });

  it('reads a negative duration as zero and a positive one as it is', () => {
    expect(eventOf('SUMMARY:A', 'DTSTART:20261012T090000', 'DURATION:-PT30M')?.duration).toBe('PT0M');
    expect(eventOf('SUMMARY:A', 'DTSTART:20261012T090000', 'DURATION:PT45M')?.duration).toBe('PT45M');
  });

  it('reads the cancelled and tentative status of an event and ignores a cancelled task status on it', () => {
    expect(eventOf('SUMMARY:A', 'STATUS:CANCELLED')?.status).toBe('cancelled');
    expect(eventOf('SUMMARY:A', 'STATUS:TENTATIVE')?.status).toBe('tentative');
    expect(eventOf('SUMMARY:A', 'STATUS:CONFIRMED')).not.toHaveProperty('status');
    const task = taskOf('SUMMARY:A', 'STATUS:CANCELLED');
    expect(task).not.toHaveProperty('status');
    expect(task?.progress).toBe('cancelled');
  });

  it('drops alarms without a readable trigger and reads a trigger relative to the end', () => {
    const event = eventOf(
      'SUMMARY:A',
      'DTSTART:20261012T090000',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER;VALUE=DATE-TIME:to-nie-jest-data',
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER;RELATED=END:-PT5M',
      'END:VALARM',
    );
    expect(event?.alerts).toEqual({
      a3: { trigger: { '@type': 'OffsetTrigger', offset: '-PT5M', relativeTo: 'end' }, action: 'display' },
    });
  });

  it('keeps an event without alarms free of an alert list', () => {
    expect(eventOf('SUMMARY:A')).not.toHaveProperty('alerts');
  });

  it('normalizes the scheme of an organizer address and skips an attendee who is the organizer', () => {
    const event = eventOf(
      'SUMMARY:A',
      'ORGANIZER:MAILTO:Anna@Example.com',
      'ATTENDEE:mailto:anna@example.com',
    );
    expect(event?.organizerCalendarAddress).toBe('mailto:Anna@Example.com');
    expect(Object.keys(event?.participants ?? {})).toEqual(['o']);
    expect(event?.participants?.['o']).not.toHaveProperty('name');
  });

  it('reads attendees of every kind, role and unknown answer', () => {
    const event = eventOf(
      'SUMMARY:A',
      'ATTENDEE:https://calendar.example.com/users/1',
      'ATTENDEE;CUTYPE=RESOURCE;ROLE=CHAIR;PARTSTAT=bogus:mailto:projector@example.com',
      'ATTENDEE;CUTYPE=INDIVIDUAL;CN=Jan:mailto:jan@example.com',
    );
    expect(event?.participants?.['p1']).toMatchObject({
      calendarAddress: 'https://calendar.example.com/users/1',
      participationStatus: 'needs-action',
      expectReply: false,
    });
    expect(event?.participants?.['p2']).toMatchObject({
      kind: 'resource',
      roles: { attendee: true, chair: true },
      participationStatus: 'needs-action',
    });
    expect(event?.participants?.['p3']).toMatchObject({ name: 'Jan', roles: { attendee: true } });
    expect(event?.participants?.['p3']).not.toHaveProperty('kind');
  });

  it('reads a task without a due date, with an unknown status and without a percentage', () => {
    const task = taskOf('SUMMARY:A', 'STATUS:SOMETHING', 'RELATED-TO;RELTYPE=CHILD:c1');
    expect(task).toMatchObject({ '@type': 'Task', progress: 'needs-action' });
    expect(task).not.toHaveProperty('due');
    expect(task).not.toHaveProperty('percentComplete');
    expect(task).not.toHaveProperty('relatedTo');
  });

  it('ignores a due date of a task that is not a date', () => {
    expect(taskOf('SUMMARY:A', 'DUE:jutro')).not.toHaveProperty('due');
  });

  it('skips components that are neither events nor tasks', () => {
    const objects = parseObjects(
      'BEGIN:VTIMEZONE',
      'TZID:Europe/Warsaw',
      'END:VTIMEZONE',
      'BEGIN:VJOURNAL',
      'SUMMARY:Dziennik',
      'END:VJOURNAL',
      'BEGIN:VEVENT',
      'SUMMARY:A',
      'END:VEVENT',
    );
    expect(objects.map((object) => object.event.title)).toEqual(['A']);
  });

  it('leaves a series without removed dates without overrides', () => {
    const event = eventOf('SUMMARY:A', 'DTSTART:20261012T090000', 'RRULE:FREQ=DAILY;COUNT=3');
    expect(event?.recurrenceRule).toMatchObject({ frequency: 'daily', count: 3 });
    expect(event).not.toHaveProperty('recurrenceOverrides');
  });

  it('keeps the removed dates of a floating series as they are, also when they are given in UTC', () => {
    const event = eventOf(
      'SUMMARY:A',
      'DTSTART:20261012T090000',
      'RRULE:FREQ=DAILY;COUNT=4',
      'EXDATE:20261013T090000',
      'EXDATE:20261014T090000Z',
    );
    expect(event?.recurrenceOverrides).toEqual({
      '2026-10-13T09:00:00': { excluded: true },
      '2026-10-14T09:00:00': { excluded: true },
    });
  });

  it('finds the changed occurrence of a floating series by its local time', () => {
    const objects = parseObjects(
      'BEGIN:VEVENT',
      'UID:f1',
      'SUMMARY:Seria',
      'DTSTART:20261012T090000',
      'RRULE:FREQ=DAILY;COUNT=3',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:f1',
      'RECURRENCE-ID:20261013T090000Z',
      'SUMMARY:Inny dzień',
      'END:VEVENT',
    );
    expect(Object.keys(objects[0]?.event.recurrenceOverrides ?? {})).toEqual(['2026-10-13T09:00:00']);
  });

  it('converts removed dates and changed occurrences given in another zone and drops the unreadable ones', () => {
    const objects = parseObjects(
      'BEGIN:VEVENT',
      'UID:s1',
      'SUMMARY:Seria',
      'DTSTART;TZID=Europe/Warsaw:20261012T090000',
      'RRULE:FREQ=DAILY;COUNT=6',
      'EXDATE:20261013T070000Z,to-nie-jest-data',
      'EXDATE;TZID=Europe/Warsaw:20261014T090000',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:s1',
      'RECURRENCE-ID:20261015T070000Z',
      'SUMMARY:Przesunięte',
      'DTSTART;TZID=Europe/Warsaw:20261015T100000',
      'END:VEVENT',
      'BEGIN:VTODO',
      'UID:s1',
      'RECURRENCE-ID:20261016T070000Z',
      'SUMMARY:Zadanie z wyjątku',
      'END:VTODO',
      'BEGIN:VEVENT',
      'UID:inna-seria',
      'RECURRENCE-ID:20261015T070000Z',
      'SUMMARY:Sierota',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:s1',
      'RECURRENCE-ID:to-nie-jest-data',
      'SUMMARY:Zepsute',
      'END:VEVENT',
    );
    const overrides = objects[0]?.event.recurrenceOverrides ?? {};
    expect(Object.keys(overrides).sort()).toEqual([
      '2026-10-13T09:00:00',
      '2026-10-14T09:00:00',
      '2026-10-15T09:00:00',
      '2026-10-16T09:00:00',
    ]);
    expect(overrides['2026-10-13T09:00:00']).toEqual({ excluded: true });
    expect(overrides['2026-10-14T09:00:00']).toEqual({ excluded: true });
    expect(overrides['2026-10-15T09:00:00']).toMatchObject({
      title: 'Przesunięte',
      start: '2026-10-15T10:00:00',
    });
    expect(overrides['2026-10-16T09:00:00']).toMatchObject({ '@type': 'Task', title: 'Zadanie z wyjątku' });
    expect(overrides['2026-10-15T09:00:00']).not.toHaveProperty('uid');
  });
});

describe('writing less common iCalendar output', () => {
  const now = new Date('2026-10-01T08:00:00Z');
  const base: CalendarEvent = {
    id: 'e1',
    calendarIds: { c1: true },
    title: 'Spotkanie',
    start: '2026-10-12T09:00:00',
    timeZone: 'Europe/Warsaw',
    duration: 'PT1H',
  };

  it('writes an organizer without a name and attendees of every kind and role', () => {
    const text = unfolded(
      serializeIcs(
        [
          {
            ...base,
            organizerCalendarAddress: 'mailto:szef@example.com',
            participants: {
              p1: { calendarAddress: 'mailto:sala@example.com', kind: 'location', roles: { chair: true } },
              p2: {
                calendarAddress: 'mailto:rzutnik@example.com',
                kind: 'resource',
                roles: { optional: true },
                expectReply: false,
              },
              p3: { calendarAddress: 'mailto:jan@example.com', name: 'Jan' },
            },
          },
        ],
        { now },
      ),
    );
    expect(text).toContain('ORGANIZER:mailto:szef@example.com');
    expect(text).toContain(
      'ATTENDEE;CUTYPE=ROOM;ROLE=CHAIR;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:sala@example.com',
    );
    expect(text).toContain(
      'ATTENDEE;CUTYPE=RESOURCE;ROLE=OPT-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:rzutnik@example.com',
    );
    expect(text).toContain(
      'ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN="Jan":mailto:jan@example.com',
    );
  });

  it('writes an organizer of an event that lists no participants', () => {
    const text = serializeIcs([{ ...base, organizerCalendarAddress: 'mailto:szef@example.com' }], { now });
    expect(text).toContain('ORGANIZER:mailto:szef@example.com');
    expect(text).not.toContain('ATTENDEE');
  });

  it('writes an alert relative to the end', () => {
    const text = serializeIcs(
      [{ ...base, alerts: { a1: { trigger: { offset: '-PT5M', relativeTo: 'end' } } } }],
      { now },
    );
    expect(text).toContain('TRIGGER;RELATED=END:-PT5M');
  });

  it('writes the link, the confidential class and the status', () => {
    const text = serializeIcs(
      [
        {
          ...base,
          virtualLocations: { v1: { uri: 'https://meet.example.com/x' } },
          privacy: 'secret',
          status: 'confirmed',
        },
      ],
      { now },
    );
    expect(text).toContain('URL:https://meet.example.com/x');
    expect(text).toContain('CLASS:CONFIDENTIAL');
    expect(text).toContain('STATUS:CONFIRMED');
  });

  it('writes a failed task as cancelled and leaves out a relation that is not a parent', () => {
    const text = serializeIcs(
      [
        {
          id: 't1',
          calendarIds: {},
          title: 'Zadanie',
          '@type': 'Task',
          progress: 'failed',
          relatedTo: { 'x-1': { relation: { child: true } } },
        },
      ],
      { now },
    );
    expect(text).toContain('STATUS:CANCELLED');
    expect(text).not.toContain('RELATED-TO');
  });

  it('stamps the document with the current time when none is given', () => {
    expect(serializeIcs([base])).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
  });

  it('writes a changed occurrence that names neither a title nor a start from the series', () => {
    const text = serializeIcs(
      [{ ...base, recurrenceOverrides: { '2026-10-19T09:00:00': { description: 'Inny opis' } } }],
      { now },
    );
    const occurrence = text.split('BEGIN:VEVENT')[2] ?? '';
    expect(occurrence).toContain('RECURRENCE-ID;TZID=Europe/Warsaw:20261019T090000');
    expect(occurrence).toContain('SUMMARY:Spotkanie');
    expect(occurrence).toContain('DTSTART;TZID=Europe/Warsaw:20261019T090000');
    expect(occurrence).toContain('DESCRIPTION:Inny opis');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
