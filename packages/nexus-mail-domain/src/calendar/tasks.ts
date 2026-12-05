// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/tasks.ts
// Responsibility:   Implements tasks.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, EventInput } from '@nexus-mail/jmap-client';
import { addDaysLocal, dateOf, parseLocal } from './local.js';
import { expandEvent } from './recurrence.js';
import { convertLocal, zonedToInstant } from './zone.js';

export type TaskPriority = 'high' | 'medium' | 'low' | 'none';
export type TaskView = 'today' | 'upcoming' | 'all' | 'done';

export interface TaskNode {
  task: CalendarEvent;
  children: TaskNode[];
}

/** iCalendar priorities: 1 to 4 are high, 5 is medium, 6 to 9 are low, 0 or none is unset. */
export function taskPriority(task: Pick<CalendarEvent, 'priority'>): TaskPriority {
  const priority = task.priority ?? 0;
  if (priority >= 1 && priority <= 4) return 'high';
  if (priority === 5) return 'medium';
  if (priority >= 6 && priority <= 9) return 'low';
  return 'none';
}

export const PRIORITY_VALUE: Record<TaskPriority, number | null> = { high: 1, medium: 5, low: 9, none: null };

export function isTask(object: CalendarEvent): boolean {
  return object['@type'] === 'Task';
}

export function isDone(task: Pick<CalendarEvent, 'progress'>): boolean {
  return task.progress === 'completed' || task.progress === 'cancelled';
}

export function parentUid(task: Pick<CalendarEvent, 'relatedTo'>): string | null {
  for (const [uid, relation] of Object.entries(task.relatedTo ?? {}))
    if (relation.relation['parent']) return uid;
  return null;
}

export function parentRelation(uid: string): NonNullable<CalendarEvent['relatedTo']> {
  return { [uid]: { '@type': 'Relation', relation: { parent: true } } };
}

/** The due date of a task in the zone of the screen, as year-month-day text, or null when it has none. */
export function dueDay(task: Pick<CalendarEvent, 'due' | 'timeZone'>, zone: string): string | null {
  if (!task.due) return null;
  return dateOf(task.timeZone ? convertLocal(task.due, task.timeZone, zone) : task.due);
}

/** Tasks with their subtasks below them, in the order given; subtasks of a missing parent stay at the top level. */
export function taskTree(tasks: readonly CalendarEvent[]): TaskNode[] {
  const nodes = new Map<string, TaskNode>();
  for (const task of tasks) nodes.set(task.uid ?? task.id, { task, children: [] });
  const roots: TaskNode[] = [];
  for (const node of nodes.values()) {
    const parent = parentUid(node.task);
    const holder = parent ? nodes.get(parent) : undefined;
    if (holder && holder !== node) holder.children.push(node);
    else roots.push(node);
  }
  return roots;
}

/** Order of the list: open before done, then by due date, then by priority, then by title. */
export function compareTasks(a: CalendarEvent, b: CalendarEvent): number {
  const rank = (task: CalendarEvent) => (task.priority && task.priority > 0 ? task.priority : 10);
  return (
    Number(isDone(a)) - Number(isDone(b)) ||
    (a.due ? 0 : 1) - (b.due ? 0 : 1) ||
    (a.due && b.due ? instantOf(a).getTime() - instantOf(b).getTime() : 0) ||
    rank(a) - rank(b) ||
    a.title.localeCompare(b.title)
  );
}

function instantOf(task: CalendarEvent): Date {
  return zonedToInstant(task.due ?? '1970-01-01T00:00:00', task.timeZone, 'UTC');
}

/**
 * The tasks a view shows. "Today" holds what is due today and what is overdue; "Upcoming" what is
 * due later; "All" every open task; "Done" the finished ones.
 */
export function tasksForView(
  tasks: readonly CalendarEvent[],
  view: TaskView,
  today: string,
  zone: string,
): CalendarEvent[] {
  const chosen = tasks.filter((task) => {
    const day = dueDay(task, zone);
    if (view === 'done') return isDone(task);
    if (isDone(task)) return false;
    if (view === 'all') return true;
    if (view === 'today') return day !== null && day <= today;
    return day !== null && day > today;
  });
  return chosen.sort(compareTasks);
}

export function isTaskOverdue(task: CalendarEvent, today: string, zone: string): boolean {
  const day = dueDay(task, zone);
  return day !== null && day < today && !isDone(task);
}

/**
 * Patch that completes a task. A repeating task is not finished: its due time (and start) move to the
 * next occurrence, so it comes back when it is next due.
 */
export function completionPatch(task: CalendarEvent, now: Date, zone: string): Record<string, unknown> {
  const due = task.due;
  if (task.recurrenceRule && due) {
    const taskZone = task.timeZone ?? zone;
    const dueInstant = zonedToInstant(due, taskZone, zone);
    const probe: CalendarEvent = { ...task, '@type': 'Event', start: due, duration: 'PT0M' };
    const later = expandEvent(probe, dueInstant, new Date(now.getTime() + 800 * 86_400_000), zone)
      .map((occurrence) => occurrence.localStart)
      .find((local) => local > due);
    if (later) {
      const shift = Math.round(
        (zonedToInstant(later, taskZone, zone).getTime() - dueInstant.getTime()) / 60_000,
      );
      return {
        due: later,
        ...(task.start ? { start: shiftMinutes(task.start, shift) } : {}),
        progress: 'needs-action',
      };
    }
  }
  return { progress: 'completed', percentComplete: 100 };
}

function shiftMinutes(local: string, minutes: number): string {
  const parts = parseLocal(local);
  const moved = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute + minutes, parts.second),
  );
  return moved.toISOString().slice(0, 19);
}

export function reopenPatch(): Record<string, unknown> {
  return { progress: 'needs-action', percentComplete: 0 };
}

/** A due time on the given day at the given minute of it. */
export function dueAt(day: string, minute: number): string {
  return `${day}T${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}:00`;
}

/** Quick due dates of the task form: today, tomorrow, in a week. */
export function dueChoices(today: string): { id: 'today' | 'tomorrow' | 'nextWeek'; date: string }[] {
  const at = `${today}T00:00:00`;
  return [
    { id: 'today', date: today },
    { id: 'tomorrow', date: addDaysLocal(at, 1).slice(0, 10) },
    { id: 'nextWeek', date: addDaysLocal(at, 7).slice(0, 10) },
  ];
}

export function newTaskInput(
  title: string,
  calendarId: string,
  options: { due?: string; zone: string; priority?: number; parent?: string | null; description?: string },
): EventInput {
  return {
    '@type': 'Task',
    calendarIds: { [calendarId]: true },
    title,
    progress: 'needs-action',
    ...(options.due ? { due: options.due, timeZone: options.zone } : {}),
    ...(options.priority ? { priority: options.priority } : {}),
    ...(options.parent ? { relatedTo: parentRelation(options.parent) } : {}),
    ...(options.description ? { description: options.description } : {}),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
