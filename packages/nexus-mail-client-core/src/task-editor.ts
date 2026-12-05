// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/task-editor.ts
// Responsibility:   Implements task-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent, EventInput, RecurrenceRule } from '@nexus-mail/jmap-client';
import { dueDay, parentRelation, parentUid, PRIORITY_VALUE, taskPriority, type TaskPriority } from '@nexus-mail/domain';
import { alertsFrom, reminderMinutes } from './event-editor.js';

/** What the person edits in a task: the same fields as the webmail's task window. */
export interface TaskDraft {
  title: string;
  description: string;
  /** `YYYY-MM-DD`, or empty for a task without a due date. */
  dueDate: string;
  /** `HH:mm`, or empty for a task due on a day, not at a time. */
  dueTime: string;
  priority: TaskPriority;
  listId: string;
  /** Uid of the task this one belongs to; empty for a top-level task. */
  parent: string;
  rule: RecurrenceRule | null;
  /** Minutes before the due time at which to remind. */
  reminders: number[];
}

export const TASK_PRIORITIES: readonly TaskPriority[] = ['none', 'low', 'medium', 'high'];

export function emptyTaskDraft(listId: string, dueDate = '', reminder: number | null = null): TaskDraft {
  return {
    title: '',
    description: '',
    dueDate,
    dueTime: '',
    priority: 'none',
    listId,
    parent: '',
    rule: null,
    reminders: reminder === null ? [] : [reminder],
  };
}

export function taskDraftFromTask(task: CalendarEvent, zone: string, fallbackListId: string): TaskDraft {
  return {
    title: task.title,
    description: task.description ?? '',
    dueDate: dueDay(task, zone) ?? '',
    dueTime: task.due && !task.showWithoutTime ? task.due.slice(11, 16) : '',
    priority: taskPriority(task),
    listId: Object.keys(task.calendarIds)[0] ?? fallbackListId,
    parent: parentUid(task) ?? '',
    rule: task.recurrenceRule ?? null,
    reminders: reminderMinutes(task.alerts),
  };
}

/** A task without a title cannot be told apart in a list, so it is not saved. */
export function checkTaskDraft(draft: TaskDraft): 'title' | null {
  return draft.title.trim() === '' ? 'title' : null;
}

/** The task to store: the draft laid over the existing task, as the webmail does. */
export function taskFromDraft(draft: TaskDraft, existing: CalendarEvent | null, zone: string): EventInput {
  const timed = draft.dueDate !== '' && draft.dueTime !== '';
  const base: EventInput = existing ? { ...existing } : { calendarIds: {}, title: '' };
  Reflect.deleteProperty(base, 'id');
  const input: EventInput = {
    ...base,
    '@type': 'Task',
    title: draft.title.trim(),
    description: draft.description,
    calendarIds: { [draft.listId]: true },
    progress: existing?.progress ?? 'needs-action',
    priority: PRIORITY_VALUE[draft.priority] ?? 0,
    timeZone: timed ? zone : null,
    showWithoutTime: draft.dueDate !== '' && !timed,
    recurrenceRule: draft.rule,
    relatedTo: draft.parent ? parentRelation(draft.parent) : null,
    alerts: draft.dueDate ? alertsFrom(draft.reminders) : null,
  };
  if (draft.dueDate) input.due = `${draft.dueDate}T${timed ? draft.dueTime : '00:00'}:00`;
  else Reflect.deleteProperty(input, 'due');
  return input;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
