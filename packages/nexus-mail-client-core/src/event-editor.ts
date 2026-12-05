// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/event-editor.ts
// Responsibility:   Implements event-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type {
  CalendarEvent,
  EventAlert,
  EventInput,
  Participant,
  RecurrenceRule,
} from '@nexus-mail/jmap-client';
import {
  addDaysLocal,
  addMinutesLocal,
  dateOf,
  diffDays,
  diffMinutes,
  durationMinutes,
  formatDuration,
  type Occurrence,
  omit,
  timeOf,
} from '@nexus-mail/domain';

export interface EventDraft {
  title: string;
  calendarId: string;
  allDay: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  timeZone: string;
  rule: RecurrenceRule | null;
  location: string;
  link: string;
  description: string;
  participants: Record<string, Participant>;
  /** Minutes before the start at which to remind, in order. */
  reminders: number[];
  busy: 'busy' | 'free';
  privacy: 'public' | 'private';
}

export interface EventDraftDefaults {
  calendarId: string;
  timeZone: string;
  /** Local start suggested for a new event (the clicked slot). */
  start: string;
  minutes: number;
  reminder: number | null;
}

const OWNER = 'owner';

export function emptyEventDraft(defaults: EventDraftDefaults): EventDraft {
  const end = addMinutesLocal(defaults.start, defaults.minutes);
  return {
    title: '',
    calendarId: defaults.calendarId,
    allDay: false,
    startDate: dateOf(defaults.start),
    startTime: timeOf(defaults.start),
    endDate: dateOf(end),
    endTime: timeOf(end),
    timeZone: defaults.timeZone,
    rule: null,
    location: '',
    link: '',
    description: '',
    participants: {},
    reminders: defaults.reminder === null ? [] : [defaults.reminder],
    busy: 'busy',
    privacy: 'public',
  };
}

export function reminderMinutes(alerts: CalendarEvent['alerts']): number[] {
  return Object.values(alerts ?? {}).flatMap((alert) =>
    'offset' in alert.trigger && alert.trigger.relativeTo !== 'end'
      ? [-durationMinutes(alert.trigger.offset)]
      : [],
  );
}

/** The form for an event or for one occurrence of a series (its own start; the series' other settings). */
export function eventDraftFromEvent(
  event: CalendarEvent,
  occurrence?: Pick<Occurrence, 'localStart' | 'localEnd' | 'event'>,
): EventDraft {
  const merged = occurrence?.event ?? event;
  const allDay = merged.showWithoutTime === true;
  const start = occurrence?.localStart ?? merged.start ?? `${dateOf(new Date().toISOString())}T09:00:00`;
  const end = occurrence?.localEnd ?? addMinutesLocal(start, durationMinutes(merged.duration));
  const lastDay = allDay ? addDaysLocal(end, -1) : end;
  return {
    title: merged.title,
    calendarId: Object.keys(event.calendarIds)[0] ?? '',
    allDay,
    startDate: dateOf(start),
    startTime: timeOf(start),
    endDate: dateOf(allDay ? (lastDay < start ? start : lastDay) : end),
    endTime: timeOf(end),
    timeZone: merged.timeZone ?? '',
    rule: event.recurrenceRule ?? null,
    location: Object.values(merged.locations ?? {})[0]?.name ?? '',
    link: Object.values(merged.virtualLocations ?? {})[0]?.uri ?? '',
    description: merged.description ?? '',
    participants: { ...merged.participants },
    reminders: reminderMinutes(merged.alerts),
    busy: merged.freeBusyStatus === 'free' ? 'free' : 'busy',
    privacy: merged.privacy === 'private' || merged.privacy === 'secret' ? 'private' : 'public',
  };
}

export type EventDraftProblem = 'title' | 'end' | 'until';

export function checkEventDraft(form: EventDraft): EventDraftProblem | null {
  if (!form.title.trim()) return 'title';
  const start = `${form.startDate}T${form.allDay ? '00:00' : form.startTime}`;
  const end = `${form.endDate}T${form.allDay ? '00:00' : form.endTime}`;
  if (end < start) return 'end';
  if (form.rule?.until && form.rule.until.slice(0, 10) < form.startDate) return 'until';
  return null;
}

/** Local start and duration of the form, in the zone chosen in it. */
export function eventDraftTimes(form: EventDraft): { start: string; duration: string } {
  if (form.allDay) {
    const days = diffDays(`${form.endDate}T00:00:00`, `${form.startDate}T00:00:00`) + 1;
    return { start: `${form.startDate}T00:00:00`, duration: formatDuration(days * 1_440) };
  }
  const start = `${form.startDate}T${form.startTime}:00`;
  return { start, duration: formatDuration(diffMinutes(`${form.endDate}T${form.endTime}:00`, start)) };
}

export function alertsFrom(minutes: readonly number[]): Record<string, EventAlert> | null {
  if (minutes.length === 0) return null;
  return Object.fromEntries(
    minutes.map((before, index): [string, EventAlert] => [
      `a${String(index + 1)}`,
      {
        '@type': 'Alert',
        trigger: { '@type': 'OffsetTrigger', offset: formatDuration(-before), relativeTo: 'start' },
        action: 'display',
      },
    ]),
  );
}

/**
 * The event to store: what the form says laid over the existing event. The organizer is the person
 * signed in as soon as anyone else is invited, so the server sends the invitations.
 */
export function eventFromDraft(
  form: EventDraft,
  existing: CalendarEvent | null,
  me: { address: string; name?: string },
): EventInput {
  const { start, duration } = eventDraftTimes(form);
  const guests = Object.entries(form.participants).filter(([key]) => key !== OWNER);
  const calendarAddress = `mailto:${me.address}`;
  const participants: Record<string, Participant> | null =
    guests.length === 0
      ? null
      : {
          [OWNER]: {
            '@type': 'Participant',
            calendarAddress,
            ...(me.name ? { name: me.name } : {}),
            roles: { owner: true, attendee: true },
            participationStatus: 'accepted',
          },
          ...Object.fromEntries(guests),
        };
  const base: EventInput = existing ? omit(existing, 'id') : { calendarIds: {}, title: '' };
  return {
    ...base,
    '@type': 'Event',
    title: form.title.trim(),
    calendarIds: { [form.calendarId]: true },
    start,
    timeZone: form.allDay ? null : form.timeZone || null,
    duration,
    showWithoutTime: form.allDay,
    description: form.description,
    locations: form.location.trim() ? { l1: { '@type': 'Location', name: form.location.trim() } } : null,
    virtualLocations: form.link.trim() ? { v1: { '@type': 'VirtualLocation', uri: form.link.trim() } } : null,
    participants,
    ...(participants
      ? { organizerCalendarAddress: existing?.organizerCalendarAddress ?? calendarAddress }
      : {}),
    recurrenceRule: form.rule,
    alerts: alertsFrom(form.reminders),
    freeBusyStatus: form.busy,
    privacy: form.privacy,
  };
}

/** Adds a person or a room to the form; one address appears once. */
export function addParticipant(
  form: EventDraft,
  person: { name: string; email: string; kind?: Participant['kind'] },
): EventDraft {
  const address = `mailto:${person.email}`.toLowerCase();
  if (Object.values(form.participants).some((entry) => entry.calendarAddress.toLowerCase() === address))
    return form;
  let index = Object.keys(form.participants).length + 1;
  while (`p${String(index)}` in form.participants) index += 1;
  return {
    ...form,
    participants: {
      ...form.participants,
      [`p${String(index)}`]: {
        '@type': 'Participant',
        calendarAddress: `mailto:${person.email}`,
        ...(person.name ? { name: person.name } : {}),
        ...(person.kind ? { kind: person.kind } : {}),
        roles: { attendee: true },
        participationStatus: 'needs-action',
        expectReply: true,
      },
    },
  };
}

export function removeParticipant(form: EventDraft, key: string): EventDraft {
  return {
    ...form,
    participants: Object.fromEntries(Object.entries(form.participants).filter(([entry]) => entry !== key)),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
