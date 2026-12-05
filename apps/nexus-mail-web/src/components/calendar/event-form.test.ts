// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/event-form.test.ts
// Responsibility:   Implements event-form.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  addParticipant,
  alertsFrom,
  checkForm,
  emptyForm,
  eventFromForm,
  formFromEvent,
  formTimes,
  reminderMinutes,
  removeParticipant,
} from './event-form';

const defaults = {
  calendarId: 'c1',
  timeZone: 'Europe/Warsaw',
  start: '2026-10-12T09:00:00',
  minutes: 60,
  reminder: 15,
};
const me = { address: 'jan@example.com', name: 'Jan' };

describe('the form of a new event', () => {
  it('starts at the chosen slot with the default length and reminder', () => {
    const form = emptyForm(defaults);
    expect(form).toMatchObject({
      startDate: '2026-10-12',
      startTime: '09:00',
      endDate: '2026-10-12',
      endTime: '10:00',
      reminders: [15],
      allDay: false,
      timeZone: 'Europe/Warsaw',
    });
    expect(emptyForm({ ...defaults, reminder: null }).reminders).toEqual([]);
    expect(emptyForm({ ...defaults, start: '2026-10-12T23:30:00' }).endDate).toBe('2026-10-13');
  });

  it('checks the title and the order of the dates', () => {
    const form = { ...emptyForm(defaults), title: 'Spotkanie' };
    expect(checkForm({ ...form, title: '  ' })).toBe('title');
    expect(checkForm({ ...form, endTime: '08:00' })).toBe('end');
    expect(checkForm({ ...form, rule: { frequency: 'daily', until: '2026-10-01T23:59:59' } })).toBe('until');
    expect(checkForm({ ...form, rule: { frequency: 'daily', until: '2026-10-20T23:59:59' } })).toBeNull();
    expect(checkForm({ ...form, allDay: true, endTime: '00:00' })).toBeNull();
  });

  it('computes the start and the length', () => {
    const form = emptyForm(defaults);
    expect(formTimes(form)).toEqual({ start: '2026-10-12T09:00:00', duration: 'PT1H' });
    expect(formTimes({ ...form, allDay: true, endDate: '2026-10-14' })).toEqual({
      start: '2026-10-12T00:00:00',
      duration: 'P3D',
    });
  });
});

describe('the event made from the form', () => {
  it('builds a timed event with place, link, reminders and visibility', () => {
    const form = {
      ...emptyForm(defaults),
      title: ' Plan ',
      location: ' Sala A ',
      link: 'https://meet.example.com/x',
      description: 'Opis',
      busy: 'free' as const,
      privacy: 'private' as const,
    };
    expect(eventFromForm(form, null, me)).toMatchObject({
      '@type': 'Event',
      title: 'Plan',
      calendarIds: { c1: true },
      start: '2026-10-12T09:00:00',
      timeZone: 'Europe/Warsaw',
      duration: 'PT1H',
      showWithoutTime: false,
      description: 'Opis',
      locations: { l1: { name: 'Sala A' } },
      virtualLocations: { v1: { uri: 'https://meet.example.com/x' } },
      participants: null,
      recurrenceRule: null,
      freeBusyStatus: 'free',
      privacy: 'private',
      alerts: { a1: { trigger: { offset: '-PT15M', relativeTo: 'start' } } },
    });
  });

  it('clears what the form leaves empty and drops the zone of an all-day event', () => {
    const event = eventFromForm(
      { ...emptyForm(defaults), title: 'Święto', allDay: true, reminders: [] },
      null,
      me,
    );
    expect(event).toMatchObject({
      timeZone: null,
      showWithoutTime: true,
      locations: null,
      virtualLocations: null,
      alerts: null,
    });
  });

  it('makes the signed-in person the organizer as soon as somebody is invited', () => {
    const form = addParticipant(
      { ...emptyForm(defaults), title: 'Zespół' },
      { name: 'Anna', email: 'anna@example.com' },
    );
    const event = eventFromForm(form, null, me);
    expect(event.organizerCalendarAddress).toBe('mailto:jan@example.com');
    expect(event.participants?.['owner']).toMatchObject({
      calendarAddress: 'mailto:jan@example.com',
      name: 'Jan',
      participationStatus: 'accepted',
      roles: { owner: true },
    });
    expect(event.participants?.['p1']).toMatchObject({
      calendarAddress: 'mailto:anna@example.com',
      name: 'Anna',
      participationStatus: 'needs-action',
    });
    const kept = eventFromForm(
      form,
      {
        id: 'e1',
        calendarIds: { c1: true },
        title: 'x',
        organizerCalendarAddress: 'mailto:szef@example.com',
      },
      me,
    );
    expect(kept.organizerCalendarAddress).toBe('mailto:szef@example.com');
  });

  it('keeps what the form does not show of an existing event', () => {
    const existing: CalendarEvent = {
      id: 'e1',
      uid: 'u',
      calendarIds: { c1: true },
      title: 'Stary',
      color: 'red',
      sequence: 4,
    };
    const event = eventFromForm({ ...emptyForm(defaults), title: 'Nowy' }, existing, me);
    expect(event).toMatchObject({ uid: 'u', color: 'red', sequence: 4, title: 'Nowy' });
    expect(event).not.toHaveProperty('id');
  });
});

describe('the form of an existing event', () => {
  const event: CalendarEvent = {
    id: 'e1',
    calendarIds: { c1: true },
    title: 'Cykl',
    start: '2026-10-12T09:00:00',
    timeZone: 'Europe/Warsaw',
    duration: 'PT90M',
    locations: { l: { name: 'Sala' } },
    virtualLocations: { v: { uri: 'https://x.example' } },
    recurrenceRule: { frequency: 'weekly' },
    alerts: {
      a: { trigger: { offset: '-PT30M' } },
      b: { trigger: { when: '2026-10-12T06:00:00Z' } },
      c: { trigger: { offset: 'PT0M', relativeTo: 'end' } },
    },
    freeBusyStatus: 'free',
    privacy: 'secret',
    participants: { p1: { calendarAddress: 'mailto:a@x.pl' } },
  };

  it('reads the fields and shows the start of an occurrence rather than of the series', () => {
    expect(formFromEvent(event)).toMatchObject({
      title: 'Cykl',
      calendarId: 'c1',
      startDate: '2026-10-12',
      startTime: '09:00',
      endTime: '10:30',
      timeZone: 'Europe/Warsaw',
      location: 'Sala',
      link: 'https://x.example',
      reminders: [30],
      busy: 'free',
      privacy: 'private',
      rule: { frequency: 'weekly' },
    });
    const later = formFromEvent(event, {
      localStart: '2026-10-19T09:00:00',
      localEnd: '2026-10-19T10:30:00',
      event,
    });
    expect(later.startDate).toBe('2026-10-19');
  });

  it('reads an all-day event with its last day', () => {
    const holiday: CalendarEvent = {
      id: 'h',
      calendarIds: { c1: true },
      title: 'Urlop',
      start: '2026-10-12T00:00:00',
      showWithoutTime: true,
      duration: 'P3D',
      timeZone: null,
    };
    expect(formFromEvent(holiday)).toMatchObject({
      allDay: true,
      startDate: '2026-10-12',
      endDate: '2026-10-14',
      timeZone: '',
    });
  });

  it('turns offsets into reminders and back', () => {
    expect(reminderMinutes(undefined)).toEqual([]);
    expect(alertsFrom([])).toBeNull();
    expect(alertsFrom([0, 60])).toEqual({
      a1: {
        '@type': 'Alert',
        trigger: { '@type': 'OffsetTrigger', offset: 'PT0M', relativeTo: 'start' },
        action: 'display',
      },
      a2: {
        '@type': 'Alert',
        trigger: { '@type': 'OffsetTrigger', offset: '-PT1H', relativeTo: 'start' },
        action: 'display',
      },
    });
  });
});

describe('invited people', () => {
  it('adds a person once and removes by key', () => {
    let form = emptyForm(defaults);
    form = addParticipant(form, { name: 'Anna', email: 'anna@example.com' });
    form = addParticipant(form, { name: 'Anna', email: 'ANNA@example.com' });
    form = addParticipant(form, { name: 'Sala', email: 'sala@example.com', kind: 'location' });
    expect(Object.keys(form.participants)).toEqual(['p1', 'p2']);
    expect(form.participants['p2']?.kind).toBe('location');
    expect(Object.keys(removeParticipant(form, 'p1').participants)).toEqual(['p2']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
