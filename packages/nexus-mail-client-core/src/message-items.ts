// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/message-items.ts
// Responsibility:   Implements message-items.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarApi } from '@nexus-mail/jmap-client';

type Calendars = Pick<CalendarApi, 'calendars' | 'save'>;

async function defaultCalendar(calendar: Calendars): Promise<string> {
  const calendars = await calendar.calendars();
  const target = calendars.find((entry) => entry.isDefault) ?? calendars[0];
  if (!target) throw new Error('no calendar');
  return target.id;
}

/** Adds an event to the default calendar, for example one the assistant proposed and the person confirmed. */
export async function addProposedEvent(
  calendar: Calendars,
  event: { title: string; start: string; durationMinutes: number },
  timeZone: string,
): Promise<void> {
  await calendar.save({
    calendarIds: { [await defaultCalendar(calendar)]: true },
    title: event.title,
    start: event.start.slice(0, 19),
    timeZone,
    duration: `PT${String(event.durationMinutes)}M`,
  });
}

/** A task named after a message, in the default calendar: what dropping a message on "Tasks" creates. */
export async function createTaskFromMessage(
  calendar: Calendars,
  subject: string,
  timeZone: string,
): Promise<void> {
  await calendar.save({
    '@type': 'Task',
    calendarIds: { [await defaultCalendar(calendar)]: true },
    title: subject,
    timeZone,
    progress: 'needs-action',
  });
}

function localDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:00:00`;
}

/** An hour-long event named after a message, starting at the next full hour. */
export async function createEventFromMessage(
  calendar: Calendars,
  subject: string,
  now: Date,
  timeZone: string,
): Promise<void> {
  const start = new Date(now);
  start.setHours(start.getHours() + 1, 0, 0, 0);
  await addProposedEvent(
    calendar,
    { title: subject, start: localDateTime(start), durationMinutes: 60 },
    timeZone,
  );
}

/** The part of the calendar API the quick actions use, answered from the offline copy so they also work without a connection. */
export function plannerCalendar(planner: {
  snapshot: () => { calendars: { id: string; isDefault?: boolean }[] };
  saveEvent: (input: Parameters<CalendarApi['save']>[0]) => Promise<void>;
}): Calendars {
  return {
    calendars: () =>
      Promise.resolve(planner.snapshot().calendars as Awaited<ReturnType<CalendarApi['calendars']>>),
    save: async (input) => {
      await planner.saveEvent(input);
      return '';
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
