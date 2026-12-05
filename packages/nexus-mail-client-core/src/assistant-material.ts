// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/assistant-material.ts
// Responsibility:   Implements assistant-material.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { isEncrypted, messageText } from '@nexus-mail/domain';
import type {
  CalendarApi,
  CalendarEvent,
  Email,
  EmailFilterCondition,
  Filter,
  MailApi,
} from '@nexus-mail/jmap-client';
import type { AssistantCalendarItem, AssistantMail } from './assistant.js';

/** Longest text of one message handed to the assistant; the service limits the whole request as well. */
const MAX_MESSAGE_CHARS = 4000;
const MAX_RESULTS = 8;
const STOP_WORDS = new Set(
  (
    'oraz albo żeby który która które jakie jaki jaka kiedy gdzie czego czemu dlaczego jest była było były będzie ' +
    'mam mamy czy dla przez przed jego jej ich nasz nasza wasz the and for with what when where which who why how ' +
    'was were is are did does have has from about that this there their'
  ).split(' '),
);

export function toAssistantMail(email: Email): AssistantMail {
  const address = (list: Email['from']) => (list ?? []).map((entry) => entry.email);
  return {
    from: address(email.from)[0] ?? '',
    to: address(email.to),
    subject: email.subject ?? '',
    date: email.receivedAt,
    text: messageText(email).slice(0, MAX_MESSAGE_CHARS),
  };
}

/** Words of a question worth searching for: at least four letters and not a common word. */
export function keywords(question: string): string[] {
  const words = question.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}.@_-]{3,}/gu) ?? [];
  return [...new Set(words.filter((word) => !STOP_WORDS.has(word)))].slice(0, 6);
}

type SearchApi = Pick<MailApi, 'queryIds' | 'emails'>;

/**
 * The messages of the whole mailbox that best match a question: first those containing every word, then
 * those containing any of them. Search runs on the server; nothing leaves the mailbox until the person asks.
 */
export async function mailboxMaterial(api: SearchApi, question: string): Promise<AssistantMail[]> {
  const words = keywords(question);
  if (words.length === 0) return [];
  const all: Filter<EmailFilterCondition> = {
    operator: 'AND',
    conditions: words.map((word) => ({ text: word })),
  };
  const any: Filter<EmailFilterCondition> = {
    operator: 'OR',
    conditions: words.map((word) => ({ text: word })),
  };
  const ids = await api.queryIds(all, MAX_RESULTS);
  if (ids.length < MAX_RESULTS && words.length > 1) {
    for (const id of await api.queryIds(any, MAX_RESULTS * 2)) {
      if (!ids.includes(id) && ids.length < MAX_RESULTS) ids.push(id);
    }
  }
  if (ids.length === 0) return [];
  return (await api.emails(ids)).list.filter(readableByAssistant).map(toAssistantMail);
}

/** An encrypted message is never material for the assistant (ADR-0011), whatever asked for it. */
const readableByAssistant = (email: Email): boolean => !isEncrypted(email);

/** The newest unread messages of the inbox, for the daily digest. */
export async function unreadMaterial(api: SearchApi, inboxId: string, limit = 15): Promise<AssistantMail[]> {
  const ids = await api.queryIds(
    { operator: 'AND', conditions: [{ inMailbox: inboxId }, { notKeyword: '$seen' }] },
    limit,
  );
  if (ids.length === 0) return [];
  return (await api.emails(ids)).list.filter(readableByAssistant).map((email) => ({
    ...toAssistantMail(email),
    text: toAssistantMail(email).text.slice(0, 1000),
  }));
}

const pad = (value: number) => String(value).padStart(2, '0');

function wallTime(date: Date): string {
  return `${String(date.getUTCFullYear())}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:00`;
}

/** Minutes of an ISO 8601 duration such as `PT1H30M` or `P1D`; zero when it cannot be read. */
export function durationMinutes(duration: string | undefined): number {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(duration ?? '');
  if (!match) return 0;
  return Number(match[1] ?? 0) * 1440 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

/** End of an event as local wall time: its start plus its duration. */
export function eventEnd(start: string, duration: string | undefined): string {
  const date = new Date(`${start.slice(0, 19)}Z`);
  return wallTime(new Date(date.getTime() + durationMinutes(duration) * 60_000));
}

type EventsApi = Pick<CalendarApi, 'events'>;

/** Events of the next `days` days as the assistant sees them; all-day entries are left out. */
export async function calendarMaterial(
  calendar: EventsApi,
  now: Date,
  days = 7,
): Promise<AssistantCalendarItem[]> {
  const until = new Date(now.getTime() + days * 86_400_000);
  const events = await calendar.events(now.toISOString(), until.toISOString());
  return events
    .filter(
      (event): event is CalendarEvent & { start: string } =>
        event['@type'] !== 'Task' && Boolean(event.start) && !event.showWithoutTime,
    )
    .slice(0, 100)
    .map((event) => {
      const place = Object.values(event.locations ?? {})[0]?.name;
      return {
        id: event.recurrenceId ? `${event.id}#${event.recurrenceId}` : event.id,
        title: event.title,
        start: event.start.slice(0, 19),
        end: eventEnd(event.start, event.duration),
        ...(place ? { location: place } : {}),
      };
    });
}

type SaveApi = Pick<CalendarApi, 'calendars' | 'save' | 'update'>;

async function defaultCalendar(calendar: Pick<CalendarApi, 'calendars'>): Promise<string> {
  const calendars = await calendar.calendars();
  const target = calendars.find((entry) => entry.isDefault) ?? calendars[0];
  if (!target) throw new Error('no calendar');
  return target.id;
}

/** A task, or a reminder (a task with the moment as its due date), after the person confirmed the proposal. */
export async function saveTask(
  calendar: SaveApi,
  task: { title: string; due?: string | undefined; notes?: string | undefined },
  timeZone: string,
): Promise<void> {
  await calendar.save({
    '@type': 'Task',
    calendarIds: { [await defaultCalendar(calendar)]: true },
    title: task.title,
    ...(task.notes ? { description: task.notes } : {}),
    ...(task.due ? { due: task.due.slice(0, 19) } : {}),
    timeZone,
    progress: 'needs-action',
  });
}

/** Moves a single event; an occurrence of a recurring event is refused, because that would change the whole series. */
export async function rescheduleEvent(
  calendar: SaveApi,
  move: { eventId: string; start: string; durationMinutes: number },
): Promise<void> {
  if (move.eventId.includes('#')) throw new Error('recurring events are moved in the calendar');
  await calendar.update(move.eventId, {
    start: move.start.slice(0, 19),
    duration: `PT${String(move.durationMinutes)}M`,
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
