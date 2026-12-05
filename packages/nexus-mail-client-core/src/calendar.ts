// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/calendar.ts
// Responsibility:   Implements calendar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, EventInput } from '@nexus-mail/jmap-client';

/** Seconds of an ISO 8601 duration (`P1DT2H30M`); weeks, days, hours, minutes and seconds are understood. */
export function durationSeconds(duration: string | undefined): number {
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(duration ?? '');
  if (!match) return 0;
  const [, weeks, days, hours, minutes, seconds] = match.map((part) => Number(part || 0));
  return (
    (weeks ?? 0) * 604800 + (days ?? 0) * 86400 + (hours ?? 0) * 3600 + (minutes ?? 0) * 60 + (seconds ?? 0)
  );
}

/** Offset in milliseconds of a time zone at an instant, by comparing the zone's wall clock with UTC. */
function zoneOffset(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(instant));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const wall = Date.UTC(
    value('year'),
    value('month') - 1,
    value('day'),
    value('hour'),
    value('minute'),
    value('second'),
  );
  return wall - Math.floor(instant / 1000) * 1000;
}

/** The instant of a local date-time (`YYYY-MM-DDTHH:mm:ss`) in a time zone; floating times use the device zone. */
export function localToDate(local: string, timeZone: string | null): Date {
  const wall = Date.parse(`${local.length === 10 ? `${local}T00:00:00` : local}Z`);
  if (timeZone === null) {
    const floating = new Date(wall);
    return new Date(
      floating.getUTCFullYear(),
      floating.getUTCMonth(),
      floating.getUTCDate(),
      floating.getUTCHours(),
      floating.getUTCMinutes(),
      floating.getUTCSeconds(),
    );
  }
  // One correction step settles the offset around daylight-saving changes.
  const first = wall - zoneOffset(wall, timeZone);
  return new Date(wall - zoneOffset(first, timeZone));
}

export interface EventInterval {
  start: Date;
  end: Date;
  allDay: boolean;
}

/** Start and end of an event or occurrence as instants. */
export function eventInterval(
  event: Pick<CalendarEvent, 'start' | 'timeZone' | 'duration' | 'showWithoutTime'>,
): EventInterval | null {
  if (!event.start) return null;
  const allDay = event.showWithoutTime === true;
  const start = allDay
    ? localToDate(event.start.slice(0, 10), null)
    : localToDate(event.start, event.timeZone ?? null);
  return { start, end: new Date(start.getTime() + durationSeconds(event.duration) * 1000), allDay };
}

/** Local `YYYY-MM-DDTHH:mm:ss` of an instant in the device's zone. */
export function toLocalString(date: Date): string {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** The first and last instant shown for a month grid, widened to whole weeks starting on `weekStartsOn` (0 = Sunday). */
export function monthRange(month: Date, weekStartsOn = 1): { from: Date; to: Date } {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const back = (first.getDay() - weekStartsOn + 7) % 7;
  const from = new Date(first.getFullYear(), first.getMonth(), 1 - back);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const forward = (weekStartsOn + 6 - last.getDay() + 7) % 7;
  const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + forward + 1);
  return { from, to };
}

export function weekRange(day: Date, weekStartsOn = 1): { from: Date; to: Date } {
  const back = (day.getDay() - weekStartsOn + 7) % 7;
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate() - back);
  return { from, to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7) };
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Events that touch a calendar day, in start order. */
export function eventsOnDay<T extends { interval: EventInterval }>(events: readonly T[], day: Date): T[] {
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const to = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  return events
    .filter(({ interval }) => interval.start < to && (interval.end > from || sameDay(interval.start, day)))
    .sort((a, b) => a.interval.start.getTime() - b.interval.start.getTime());
}

export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface EventForm {
  title: string;
  /** Local date-time `YYYY-MM-DDTHH:mm`, or a date `YYYY-MM-DD` when `allDay`. */
  start: string;
  end: string;
  allDay: boolean;
  location: string;
  description: string;
  guests: string[];
  repeat: Repeat;
}

/** Event with end before start is refused before it reaches the server. */
export class EventFormError extends Error {
  constructor() {
    super('the event ends before it starts');
    this.name = 'EventFormError';
  }
}

export function eventFromForm(form: EventForm, calendarId: string, timeZone: string): EventInput {
  const day = (value: string) => value.slice(0, 10);
  const startMs = Date.parse(`${form.allDay ? day(form.start) : form.start}Z`);
  const endMs = Date.parse(`${form.allDay ? day(form.end) : form.end}Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) throw new EventFormError();
  const seconds = (endMs - startMs) / 1000 + (form.allDay ? 86400 : 0);
  const guests = form.guests.map((address) => address.trim()).filter(Boolean);
  const days = Math.floor(seconds / 86400);
  const rest = seconds % 86400;
  const duration =
    days === 0 && rest === 0 ? 'PT0S' : `P${days ? `${days}D` : ''}${rest ? `T${secondsToTime(rest)}` : ''}`;
  return {
    calendarIds: { [calendarId]: true },
    '@type': 'Event',
    title: form.title.trim(),
    ...(form.description ? { description: form.description } : {}),
    start: form.allDay ? `${day(form.start)}T00:00:00` : withSeconds(form.start),
    timeZone: form.allDay ? null : timeZone,
    duration,
    ...(form.allDay ? { showWithoutTime: true } : {}),
    ...(form.location ? { locations: { l1: { name: form.location } } } : {}),
    ...(guests.length > 0
      ? {
          participants: Object.fromEntries(
            guests.map((address, index) => [
              `g${index + 1}`,
              {
                '@type': 'Participant' as const,
                calendarAddress: `mailto:${address}`,
                roles: { attendee: true as const },
                participationStatus: 'needs-action' as const,
                expectReply: true,
              },
            ]),
          ),
        }
      : {}),
    ...(form.repeat !== 'none'
      ? { recurrenceRule: { '@type': 'RecurrenceRule' as const, frequency: form.repeat } }
      : {}),
  };
}

function withSeconds(value: string): string {
  return value.length === 16 ? `${value}:00` : value;
}

function secondsToTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return `${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${rest ? `${rest}S` : ''}`;
}

/** The own participation of the person in an event, to offer accept/decline when invited. */
export function ownParticipation(
  event: Pick<CalendarEvent, 'participants'>,
  ownAddress: string,
): { id: string; status: string } | null {
  for (const [id, participant] of Object.entries(event.participants ?? {})) {
    if (participant.calendarAddress.toLowerCase() === `mailto:${ownAddress.toLowerCase()}`) {
      return { id, status: participant.participationStatus ?? 'needs-action' };
    }
  }
  return null;
}

const REPEATS: Record<string, Repeat> = {
  daily: 'daily',
  weekly: 'weekly',
  monthly: 'monthly',
  yearly: 'yearly',
};

/** The form for an existing event, with times in the device's zone; all-day events end on their last day. */
export function formFromEvent(event: CalendarEvent): EventForm | null {
  const interval = eventInterval(event);
  if (!interval) return null;
  const local = (date: Date) => toLocalString(date).slice(0, 16);
  const lastDay = new Date(interval.end.getTime() - 1);
  const guests = Object.values(event.participants ?? {})
    .filter((participant) => !participant.roles?.['owner'])
    .map((participant) => participant.calendarAddress.replace(/^mailto:/i, ''));
  return {
    title: event.title,
    start: interval.allDay ? toLocalString(interval.start).slice(0, 10) : local(interval.start),
    end: interval.allDay
      ? toLocalString(interval.end > interval.start ? lastDay : interval.start).slice(0, 10)
      : local(interval.end),
    allDay: interval.allDay,
    location: Object.values(event.locations ?? {})[0]?.name ?? '',
    description: event.description ?? '',
    guests,
    repeat: REPEATS[event.recurrenceRule?.frequency ?? ''] ?? 'none',
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
