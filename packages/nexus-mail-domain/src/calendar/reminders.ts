// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/reminders.ts
// Responsibility:   Implements reminders.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, EventAlert } from '@nexus-mail/jmap-client';
import { durationMinutes } from './local.js';
import { expandEvents } from './recurrence.js';
import { zonedToInstant } from './zone.js';

export interface Reminder {
  /** Stable across reloads: the occurrence and the alert, so a reminder is shown once. */
  key: string;
  at: Date;
  title: string;
  eventId: string;
  /** When the thing the reminder is about begins (the event start, or the task's due time). */
  subjectAt: Date;
  isTask: boolean;
  location: string | null;
}

/** Longest lead time looked for: alerts further ahead than a week are not scheduled in the browser. */
const MAX_LEAD_MINUTES = 7 * 1_440;

function alertTime(alert: EventAlert, start: Date, end: Date): Date | null {
  if ('when' in alert.trigger) {
    const when = new Date(alert.trigger.when);
    return Number.isNaN(when.getTime()) ? null : when;
  }
  const base = alert.trigger.relativeTo === 'end' ? end : start;
  return new Date(base.getTime() + durationMinutes(alert.trigger.offset) * 60_000);
}

/**
 * Reminders that fall in `(after, until]`. Series are expanded around the range, so the alert of a
 * weekly meeting fires for each occurrence; open tasks remind relative to their due time.
 */
export function remindersBetween(
  events: readonly CalendarEvent[],
  after: Date,
  until: Date,
  fallbackZone: string,
): Reminder[] {
  const reach = new Date(until.getTime() + MAX_LEAD_MINUTES * 60_000);
  const lookBehind = new Date(after.getTime() - 86_400_000);
  const found: Reminder[] = [];
  const consider = (
    key: string,
    event: CalendarEvent,
    start: Date,
    end: Date,
    eventId: string,
    isTask: boolean,
  ) => {
    for (const [alertId, alert] of Object.entries(event.alerts ?? {})) {
      const at = alertTime(alert, start, end);
      if (!at || at <= after || at > until) continue;
      found.push({
        key: `${key}|${alertId}`,
        at,
        title: event.title,
        eventId,
        subjectAt: start,
        isTask,
        location: Object.values(event.locations ?? {})[0]?.name ?? null,
      });
    }
  };
  for (const occurrence of expandEvents(
    events.filter((event) => event['@type'] !== 'Task'),
    lookBehind,
    reach,
    fallbackZone,
  ))
    consider(occurrence.key, occurrence.event, occurrence.start, occurrence.end, occurrence.eventId, false);
  for (const task of events) {
    if (task['@type'] !== 'Task' || !task.due || task.progress === 'completed') continue;
    const due = zonedToInstant(task.due, task.timeZone, fallbackZone);
    consider(`${task.id}|`, task, due, due, task.id, true);
  }
  return found.sort((a, b) => a.at.getTime() - b.at.getTime());
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
