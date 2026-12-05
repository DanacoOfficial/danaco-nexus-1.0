// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/task-lists.ts
// Responsibility:   Implements task-lists.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Calendar, SettingsApi } from '@nexus-mail/jmap-client';
import type { CalendarController } from './collab/calendar-controller.js';

/**
 * The calendars that serve as lists of tasks: the ones the person marked in the account, else the default calendar
 * (or the first) so that tasks always have a place.
 */
export function taskListCalendars(calendars: readonly Calendar[], taskLists: readonly string[]): Calendar[] {
  const chosen = calendars.filter((calendar) => taskLists.includes(calendar.id));
  if (chosen.length > 0) return chosen;
  const fallback = calendars.find((calendar) => calendar.isDefault) ?? calendars[0];
  return fallback ? [fallback] : [];
}

/** The calendars of the calendar module: the ones that are not lists of tasks. */
export function eventCalendars(calendars: readonly Calendar[], taskLists: readonly string[]): Calendar[] {
  return calendars.filter((calendar) => !taskLists.includes(calendar.id));
}

/** Makes a new list of tasks (a calendar the calendar module does not show) and marks it in the account. Returns the marked lists. */
export async function createTaskList(
  planner: Pick<CalendarController, 'createCalendar'>,
  settings: Pick<SettingsApi, 'update'>,
  current: readonly string[],
  name: string,
): Promise<string[]> {
  const id = await planner.createCalendar(name.trim(), 'teal');
  const next = [...current, id];
  await settings.update({ taskLists: next });
  return next;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
