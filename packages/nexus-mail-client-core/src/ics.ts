// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/ics.ts
// Responsibility:   Implements ics.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { parseIcs as parseCalendar } from '@nexus-mail/domain';
import type { EventInput, RecurrenceRule } from '@nexus-mail/jmap-client';

/** Frequencies the calendar server accepts; finer ones (hourly and below) are not recurrences it can store. */
const FREQUENCIES: readonly RecurrenceRule['frequency'][] = ['daily', 'weekly', 'monthly', 'yearly'];

/** The parts of an iCalendar event (RFC 5545) that Nexus Mail shows and imports. */
export interface IcsEvent {
  uid: string | null;
  summary: string;
  description: string;
  location: string;
  /** Local date-time `YYYY-MM-DDTHH:mm:ss`, or a date `YYYY-MM-DD` for all-day events. */
  start: string;
  allDay: boolean;
  timeZone: string | null;
  /** ISO 8601 duration. */
  duration: string;
  organizer: { email: string; name: string | null } | null;
  attendees: { email: string; name: string | null; status: string | null }[];
  recurrence: {
    frequency: RecurrenceRule['frequency'];
    interval: number | null;
    count: number | null;
    until: string | null;
  } | null;
  /** iTIP method of the message (`REQUEST`, `REPLY`, `CANCEL`) when the file is an invitation. */
  method: string | null;
}

export function isoDuration(milliseconds: number): string {
  const total = Math.max(0, Math.round(milliseconds / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const time = `${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${seconds ? `${seconds}S` : ''}`;
  if (days === 0 && time === '') return 'PT0S';
  return `P${days ? `${days}D` : ''}${time ? `T${time}` : ''}`;
}

const stripMailto = (address: string) => address.replace(/^mailto:/i, '').trim();

/**
 * The events of an iCalendar file. Reading is the calendar parser of `@nexus-mail/domain` (one parser for the
 * whole app); this keeps the flat shape the invitation card and the import show. A bare `VEVENT` list without
 * the surrounding `VCALENDAR` is accepted as before.
 */
export function parseIcs(text: string): IcsEvent[] {
  const source = /BEGIN:VCALENDAR/i.test(text) ? text : `BEGIN:VCALENDAR\r\n${text}\r\nEND:VCALENDAR`;
  const document = parseCalendar(source);
  const events: IcsEvent[] = [];
  for (const { kind, event } of document.objects) {
    if (kind !== 'event' || !event.start) continue;
    const allDay = event.showWithoutTime === true;
    const rule = event.recurrenceRule;
    const frequency = rule && FREQUENCIES.find((known) => known === rule.frequency);
    const organizerAddress = event.organizerCalendarAddress;
    const participants = Object.entries(event.participants ?? {});
    const owner = participants.find(([, participant]) => participant.roles?.['owner']);
    events.push({
      uid: event.uid ?? null,
      summary: event.title,
      description: event.description ?? '',
      location: Object.values(event.locations ?? {})[0]?.name ?? '',
      start: allDay ? event.start.slice(0, 10) : event.start,
      allDay,
      timeZone: event.timeZone ?? null,
      duration: event.duration ?? (allDay ? 'P1D' : 'PT0S'),
      organizer: organizerAddress
        ? { email: stripMailto(organizerAddress), name: owner?.[1].name ?? null }
        : null,
      attendees: participants
        .filter(([, participant]) => !participant.roles?.['owner'])
        .map(([, participant]) => ({
          email: stripMailto(participant.calendarAddress),
          name: participant.name ?? null,
          status: participant.participationStatus ?? null,
        })),
      recurrence:
        rule && frequency
          ? {
              frequency,
              interval: rule.interval ?? null,
              count: rule.count ?? null,
              until: rule.until ? (rule.until.length === 10 ? `${rule.until}T00:00:00` : rule.until) : null,
            }
          : null,
      method: document.method,
    });
  }
  return events;
}

const PARTICIPATION: Record<
  string,
  NonNullable<NonNullable<EventInput['participants']>[string]['participationStatus']>
> = {
  'needs-action': 'needs-action',
  accepted: 'accepted',
  declined: 'declined',
  tentative: 'tentative',
  delegated: 'delegated',
};

/** The event as JSCalendar for `CalendarEvent/set`; guests are kept so the server shows them, not invited again. */
export function toEventInput(event: IcsEvent, calendarId: string): EventInput {
  const participants: NonNullable<EventInput['participants']> = {};
  event.attendees.forEach((attendee, index) => {
    participants[`p${index + 1}`] = {
      '@type': 'Participant',
      ...(attendee.name ? { name: attendee.name } : {}),
      calendarAddress: `mailto:${attendee.email}`,
      roles: { attendee: true },
      participationStatus: PARTICIPATION[attendee.status ?? ''] ?? 'needs-action',
    };
  });
  const rule = event.recurrence;
  return {
    calendarIds: { [calendarId]: true },
    '@type': 'Event',
    title: event.summary,
    ...(event.description ? { description: event.description } : {}),
    start: event.allDay ? `${event.start}T00:00:00` : event.start,
    timeZone: event.allDay ? null : event.timeZone,
    duration: event.duration,
    ...(event.allDay ? { showWithoutTime: true } : {}),
    ...(event.location ? { locations: { l1: { name: event.location } } } : {}),
    ...(event.attendees.length > 0 ? { participants } : {}),
    ...(event.organizer ? { organizerCalendarAddress: `mailto:${event.organizer.email}` } : {}),
    ...(event.uid ? { uid: event.uid } : {}),
    ...(rule
      ? {
          recurrenceRule: {
            '@type': 'RecurrenceRule' as const,
            frequency: rule.frequency,
            ...(rule.interval ? { interval: rule.interval } : {}),
            ...(rule.count ? { count: rule.count } : {}),
            ...(rule.until ? { until: rule.until } : {}),
          },
        }
      : {}),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
