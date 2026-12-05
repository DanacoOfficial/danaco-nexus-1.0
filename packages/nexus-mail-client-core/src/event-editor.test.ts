// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/event-editor.test.ts
// Responsibility:   Implements event-editor.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, Participant } from '@nexus-mail/jmap-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addParticipant,
  alertsFrom,
  checkEventDraft,
  emptyEventDraft,
  type EventDraft,
  eventDraftFromEvent,
  eventDraftTimes,
  eventFromDraft,
  reminderMinutes,
  removeParticipant,
} from './event-editor.js';

const event = (over: Record<string, unknown> = {}): CalendarEvent =>
  ({
    id: 'ev1',
    '@type': 'Event',
    title: 'Spotkanie',
    calendarIds: { cal1: true },
    start: '2026-11-06T10:00:00',
    duration: 'PT1H',
    ...over,
  }) as unknown as CalendarEvent;

const draft = (over: Partial<EventDraft> = {}): EventDraft => ({
  ...emptyEventDraft({ calendarId: 'cal1', timeZone: 'Europe/Warsaw', start: '2026-11-06T10:00:00', minutes: 60, reminder: null }),
  title: 'Spotkanie',
  ...over,
});

afterEach(() => {
  vi.useRealTimers();
});

describe('new event', () => {
  it('starts in the clicked slot, lasts as long as asked and reminds when a default is set', () => {
    expect(
      emptyEventDraft({ calendarId: 'c', timeZone: 'UTC', start: '2026-11-06T23:30:00', minutes: 60, reminder: 15 }),
    ).toEqual({
      title: '',
      calendarId: 'c',
      allDay: false,
      startDate: '2026-11-06',
      startTime: '23:30',
      endDate: '2026-11-07',
      endTime: '00:30',
      timeZone: 'UTC',
      rule: null,
      location: '',
      link: '',
      description: '',
      participants: {},
      reminders: [15],
      busy: 'busy',
      privacy: 'public',
    });
    expect(draft().reminders).toEqual([]);
  });
});

describe('reminders', () => {
  it('reads minutes before the start and skips alerts that count from the end or have an absolute time', () => {
    const alerts = {
      a: { trigger: { '@type': 'OffsetTrigger', offset: '-PT15M', relativeTo: 'start' } },
      b: { trigger: { '@type': 'OffsetTrigger', offset: '-P1D' } },
      c: { trigger: { '@type': 'OffsetTrigger', offset: '-PT5M', relativeTo: 'end' } },
      d: { trigger: { '@type': 'AbsoluteTrigger', when: '2026-11-06T09:00:00Z' } },
    } as unknown as CalendarEvent['alerts'];
    expect(reminderMinutes(alerts)).toEqual([15, 1440]);
    expect(reminderMinutes(undefined)).toEqual([]);
    expect(reminderMinutes(null)).toEqual([]);
  });

  it('writes numbered alerts relative to the start, or none', () => {
    expect(alertsFrom([])).toBeNull();
    expect(alertsFrom([10, 1440])).toEqual({
      a1: { '@type': 'Alert', trigger: { '@type': 'OffsetTrigger', offset: '-PT10M', relativeTo: 'start' }, action: 'display' },
      a2: { '@type': 'Alert', trigger: { '@type': 'OffsetTrigger', offset: '-P1D', relativeTo: 'start' }, action: 'display' },
    });
  });
});

describe('form from an event', () => {
  it('reads a timed event with everything the form shows', () => {
    const form = eventDraftFromEvent(
      event({
        timeZone: 'Europe/Warsaw',
        recurrenceRule: { frequency: 'weekly' },
        locations: { l: { name: 'Sala 1' } },
        virtualLocations: { v: { uri: 'https://meet.example.pl/x' } },
        description: 'Omówienie',
        participants: { p1: { calendarAddress: 'mailto:a@x.pl' } },
        alerts: { a: { trigger: { offset: '-PT30M', relativeTo: 'start' } } },
        freeBusyStatus: 'free',
        privacy: 'secret',
      }),
    );
    expect(form).toEqual({
      title: 'Spotkanie',
      calendarId: 'cal1',
      allDay: false,
      startDate: '2026-11-06',
      startTime: '10:00',
      endDate: '2026-11-06',
      endTime: '11:00',
      timeZone: 'Europe/Warsaw',
      rule: { frequency: 'weekly' },
      location: 'Sala 1',
      link: 'https://meet.example.pl/x',
      description: 'Omówienie',
      participants: { p1: { calendarAddress: 'mailto:a@x.pl' } },
      reminders: [30],
      busy: 'free',
      privacy: 'private',
    });
  });

  it('reads one occurrence of a series with its own start and the settings of that occurrence', () => {
    const series = event({ title: 'Cykl', recurrenceRule: { frequency: 'daily' } });
    const form = eventDraftFromEvent(series, {
      localStart: '2026-11-10T08:00:00',
      localEnd: '2026-11-10T09:30:00',
      event: event({ title: 'Cykl (zmiana)', timeZone: 'UTC', privacy: 'private' }),
    });
    expect(form).toMatchObject({
      title: 'Cykl (zmiana)',
      startDate: '2026-11-10',
      startTime: '08:00',
      endDate: '2026-11-10',
      endTime: '09:30',
      timeZone: 'UTC',
      rule: { frequency: 'daily' },
      privacy: 'private',
    });
  });

  it('shows the last day of an all-day event, never before its first', () => {
    const multi = eventDraftFromEvent(event({ showWithoutTime: true, start: '2026-11-06T00:00:00', duration: 'P3D' }));
    expect(multi).toMatchObject({ allDay: true, startDate: '2026-11-06', endDate: '2026-11-08' });
    const single = eventDraftFromEvent(event({ showWithoutTime: true, start: '2026-11-06T00:00:00', duration: 'P1D' }));
    expect(single).toMatchObject({ startDate: '2026-11-06', endDate: '2026-11-06' });
    const zero = eventDraftFromEvent(event({ showWithoutTime: true, start: '2026-11-06T00:00:00', duration: 'PT0M' }));
    expect(zero).toMatchObject({ startDate: '2026-11-06', endDate: '2026-11-06' });
  });

  it('falls back to nine in the morning today for an event without a start, and to plain defaults', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-06T12:00:00Z'));
    const form = eventDraftFromEvent(event({ start: undefined, duration: undefined, calendarIds: {}, title: '' }));
    expect(form).toMatchObject({
      calendarId: '',
      startDate: '2026-11-06',
      startTime: '09:00',
      endTime: '09:00',
      timeZone: '',
      rule: null,
      location: '',
      link: '',
      description: '',
      participants: {},
      busy: 'busy',
      privacy: 'public',
    });
  });
});

describe('checking the form', () => {
  it('needs a title and an end that does not come before the start', () => {
    expect(checkEventDraft(draft({ title: '  ' }))).toBe('title');
    expect(checkEventDraft(draft({ endTime: '09:59' }))).toBe('end');
    expect(checkEventDraft(draft({ endTime: '10:00' }))).toBeNull();
    expect(checkEventDraft(draft({ allDay: true, endTime: '00:00', startTime: '23:00' }))).toBeNull();
    expect(checkEventDraft(draft({ allDay: true, endDate: '2026-11-05' }))).toBe('end');
  });

  it('wants a series to end after its first day', () => {
    expect(checkEventDraft(draft({ rule: { frequency: 'daily', until: '2026-11-05T00:00:00' } }))).toBe('until');
    expect(checkEventDraft(draft({ rule: { frequency: 'daily', until: '2026-11-06T00:00:00' } }))).toBeNull();
    expect(checkEventDraft(draft({ rule: { frequency: 'daily' } }))).toBeNull();
  });
});

describe('times of the form', () => {
  it('gives start and duration of a timed event', () => {
    expect(eventDraftTimes(draft({ endDate: '2026-11-07', endTime: '10:30' }))).toEqual({
      start: '2026-11-06T10:00:00',
      duration: 'P1DT30M',
    });
  });

  it('counts whole days for an all-day event, the last day included', () => {
    expect(eventDraftTimes(draft({ allDay: true, endDate: '2026-11-08' }))).toEqual({ start: '2026-11-06T00:00:00', duration: 'P3D' });
  });
});

describe('event from the form', () => {
  const me = { address: 'jan@example.pl', name: 'Jan' };

  it('builds an event without guests: no participants and no organizer', () => {
    const input = eventFromDraft(
      draft({ title: ' Spotkanie ', location: ' Sala ', link: ' https://x.pl ', description: 'Opis', reminders: [10], busy: 'free', privacy: 'private' }),
      null,
      me,
    );
    expect(input).toEqual({
      calendarIds: { cal1: true },
      '@type': 'Event',
      title: 'Spotkanie',
      start: '2026-11-06T10:00:00',
      timeZone: 'Europe/Warsaw',
      duration: 'PT1H',
      showWithoutTime: false,
      description: 'Opis',
      locations: { l1: { '@type': 'Location', name: 'Sala' } },
      virtualLocations: { v1: { '@type': 'VirtualLocation', uri: 'https://x.pl' } },
      participants: null,
      recurrenceRule: null,
      alerts: alertsFrom([10]),
      freeBusyStatus: 'free',
      privacy: 'private',
    });
  });

  it('drops the time zone of an all-day event and the empty optional fields', () => {
    const input = eventFromDraft(draft({ allDay: true, timeZone: '' }), null, me);
    expect(input).toMatchObject({ timeZone: null, showWithoutTime: true, locations: null, virtualLocations: null, alerts: null });
    expect(eventFromDraft(draft({ timeZone: '' }), null, me).timeZone).toBeNull();
  });

  it('makes the person the organizer as soon as anyone else is invited', () => {
    const guest = { '@type': 'Participant', calendarAddress: 'mailto:ola@example.pl', roles: { attendee: true } } as Participant;
    const input = eventFromDraft(draft({ participants: { p1: guest } }), null, me);
    expect(input.participants).toEqual({
      owner: {
        '@type': 'Participant',
        calendarAddress: 'mailto:jan@example.pl',
        name: 'Jan',
        roles: { owner: true, attendee: true },
        participationStatus: 'accepted',
      },
      p1: guest,
    });
    expect(input.organizerCalendarAddress).toBe('mailto:jan@example.pl');
    const unnamed = eventFromDraft(draft({ participants: { p1: guest } }), null, { address: 'jan@example.pl' });
    expect(unnamed.participants?.['owner']).not.toHaveProperty('name');
  });

  it('keeps the organizer an existing event already has, and ignores an owner entry in the form', () => {
    const guest = { '@type': 'Participant', calendarAddress: 'mailto:ola@example.pl', roles: { attendee: true } } as Participant;
    const existing = event({ organizerCalendarAddress: 'mailto:organizer@example.pl', uid: 'u1', color: 'red' });
    const input = eventFromDraft(draft({ participants: { owner: guest, p1: guest } }), existing, me);
    expect(input.organizerCalendarAddress).toBe('mailto:organizer@example.pl');
    expect(Object.keys(input.participants ?? {})).toEqual(['owner', 'p1']);
    expect(input).toMatchObject({ uid: 'u1', color: 'red' });
    expect(input).not.toHaveProperty('id');
  });
});

describe('people on the form', () => {
  it('adds a person once, whatever the case of the address, with the next free key', () => {
    const base = draft();
    const first = addParticipant(base, { name: 'Ola', email: 'Ola@Example.pl' });
    expect(first.participants).toEqual({
      p1: {
        '@type': 'Participant',
        calendarAddress: 'mailto:Ola@Example.pl',
        name: 'Ola',
        roles: { attendee: true },
        participationStatus: 'needs-action',
        expectReply: true,
      },
    });
    expect(addParticipant(first, { name: 'Ola', email: 'ola@example.pl' })).toBe(first);
    const second = addParticipant(first, { name: '', email: 'sala@example.pl', kind: 'location' });
    expect(second.participants['p2']).toMatchObject({ calendarAddress: 'mailto:sala@example.pl', kind: 'location' });
    expect(second.participants['p2']).not.toHaveProperty('name');
  });

  it('skips a key that is taken', () => {
    const taken = { '@type': 'Participant', calendarAddress: 'mailto:x@example.pl' } as Participant;
    const form = addParticipant(draft({ participants: { p2: taken } }), { name: 'Ola', email: 'ola@example.pl' });
    expect(Object.keys(form.participants)).toEqual(['p2', 'p3']);
  });

  it('removes a person by key', () => {
    const form = addParticipant(draft(), { name: 'Ola', email: 'ola@example.pl' });
    expect(removeParticipant(form, 'p1').participants).toEqual({});
    expect(removeParticipant(form, 'zzz').participants).toEqual(form.participants);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
