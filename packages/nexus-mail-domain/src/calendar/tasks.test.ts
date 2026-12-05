// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/tasks.test.ts
// Responsibility:   Implements tasks.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  compareTasks,
  completionPatch,
  dueAt,
  dueChoices,
  dueDay,
  isDone,
  isTask,
  isTaskOverdue,
  newTaskInput,
  parentRelation,
  parentUid,
  PRIORITY_VALUE,
  reopenPatch,
  taskPriority,
  tasksForView,
  taskTree,
} from './tasks.js';

const WARSAW = 'Europe/Warsaw';

function task(id: string, extra: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id,
    uid: `uid-${id}`,
    calendarIds: { c1: true },
    '@type': 'Task',
    title: id,
    progress: 'needs-action',
    ...extra,
  };
}

describe('priority and state', () => {
  it('groups iCalendar priorities', () => {
    expect(taskPriority({ priority: 1 })).toBe('high');
    expect(taskPriority({ priority: 4 })).toBe('high');
    expect(taskPriority({ priority: 5 })).toBe('medium');
    expect(taskPriority({ priority: 9 })).toBe('low');
    expect(taskPriority({ priority: 0 })).toBe('none');
    expect(taskPriority({})).toBe('none');
    expect(PRIORITY_VALUE).toEqual({ high: 1, medium: 5, low: 9, none: null });
  });

  it('tells tasks and finished work apart', () => {
    expect(isTask(task('a'))).toBe(true);
    expect(isTask({ id: 'e', calendarIds: {}, title: 'e' })).toBe(false);
    expect(isDone({ progress: 'completed' })).toBe(true);
    expect(isDone({ progress: 'cancelled' })).toBe(true);
    expect(isDone({ progress: 'in-process' })).toBe(false);
    expect(isDone({})).toBe(false);
  });
});

describe('subtasks', () => {
  it('nests subtasks below their parent and keeps orphans at the top', () => {
    const tree = taskTree([
      task('a'),
      task('b', { relatedTo: parentRelation('uid-a') }),
      task('c', { relatedTo: parentRelation('uid-b') }),
      task('orphan', { relatedTo: parentRelation('uid-missing') }),
      task('self', { relatedTo: parentRelation('uid-self') }),
    ]);
    expect(tree.map((node) => node.task.id)).toEqual(['a', 'orphan', 'self']);
    expect(tree[0]?.children[0]?.task.id).toBe('b');
    expect(tree[0]?.children[0]?.children[0]?.task.id).toBe('c');
    expect(parentUid(task('b', { relatedTo: parentRelation('uid-a') }))).toBe('uid-a');
    expect(parentUid(task('x', { relatedTo: { u: { relation: { child: true } } } }))).toBeNull();
    expect(parentUid(task('y'))).toBeNull();
  });
});

describe('views', () => {
  const today = '2026-10-12';
  const tasks = [
    task('overdue', { due: '2026-10-10T09:00:00', timeZone: WARSAW }),
    task('today', { due: '2026-10-12T18:00:00', timeZone: WARSAW }),
    task('later', { due: '2026-10-20T09:00:00', timeZone: WARSAW }),
    task('undated'),
    task('finished', { progress: 'completed', due: '2026-10-11T09:00:00', timeZone: WARSAW }),
  ];

  it('shows what is due today or overdue under Today', () => {
    expect(tasksForView(tasks, 'today', today, WARSAW).map((t) => t.id)).toEqual(['overdue', 'today']);
  });

  it('shows later tasks under Upcoming, all open ones under All and finished ones under Done', () => {
    expect(tasksForView(tasks, 'upcoming', today, WARSAW).map((t) => t.id)).toEqual(['later']);
    expect(tasksForView(tasks, 'all', today, WARSAW).map((t) => t.id)).toEqual([
      'overdue',
      'today',
      'later',
      'undated',
    ]);
    expect(tasksForView(tasks, 'done', today, WARSAW).map((t) => t.id)).toEqual(['finished']);
  });

  it('reads the due day in the zone of the screen', () => {
    const evening = task('e', { due: '2026-10-12T23:30:00', timeZone: WARSAW });
    expect(dueDay(evening, WARSAW)).toBe('2026-10-12');
    expect(dueDay(evening, 'Asia/Tokyo')).toBe('2026-10-13');
    expect(dueDay(task('n'), WARSAW)).toBeNull();
    expect(dueDay({ due: '2026-10-12T09:00:00', timeZone: null }, 'Asia/Tokyo')).toBe('2026-10-12');
  });

  it('marks overdue tasks', () => {
    expect(isTaskOverdue(tasks[0] as CalendarEvent, today, WARSAW)).toBe(true);
    expect(isTaskOverdue(tasks[1] as CalendarEvent, today, WARSAW)).toBe(false);
    expect(isTaskOverdue(tasks[4] as CalendarEvent, today, WARSAW)).toBe(false);
    expect(isTaskOverdue(tasks[3] as CalendarEvent, today, WARSAW)).toBe(false);
  });

  it('orders open before done, by due time, then priority, then title', () => {
    const ordered = [
      task('z-low', { priority: 9, due: '2026-10-12T09:00:00', timeZone: WARSAW }),
      task('a-high', { priority: 1, due: '2026-10-12T09:00:00', timeZone: WARSAW }),
      task('b-undated'),
      task('c-done', { progress: 'completed' }),
      task('early', { due: '2026-10-11T09:00:00', timeZone: WARSAW }),
    ].sort(compareTasks);
    expect(ordered.map((t) => t.id)).toEqual(['early', 'a-high', 'z-low', 'b-undated', 'c-done']);
  });
});

describe('completing', () => {
  const now = new Date('2026-10-12T10:00:00Z');

  it('finishes an ordinary task and reopens it', () => {
    expect(completionPatch(task('a'), now, WARSAW)).toEqual({ progress: 'completed', percentComplete: 100 });
    expect(reopenPatch()).toEqual({ progress: 'needs-action', percentComplete: 0 });
  });

  it('moves a repeating task to its next due time instead of finishing it', () => {
    const weekly = task('w', {
      due: '2026-10-12T09:00:00',
      start: '2026-10-12T08:00:00',
      timeZone: WARSAW,
      recurrenceRule: { frequency: 'weekly' },
    });
    expect(completionPatch(weekly, now, WARSAW)).toEqual({
      due: '2026-10-19T09:00:00',
      start: '2026-10-19T08:00:00',
      progress: 'needs-action',
    });
  });

  it('finishes a repeating task that has no due date or no later occurrence', () => {
    expect(completionPatch(task('n', { recurrenceRule: { frequency: 'daily' } }), now, WARSAW)).toEqual({
      progress: 'completed',
      percentComplete: 100,
    });
    const ended = task('e', {
      due: '2026-10-12T09:00:00',
      timeZone: WARSAW,
      recurrenceRule: { frequency: 'daily', count: 1 },
    });
    expect(completionPatch(ended, now, WARSAW)).toEqual({ progress: 'completed', percentComplete: 100 });
  });
});

describe('creating', () => {
  it('builds a task with the fields given', () => {
    expect(
      newTaskInput('Kupić mleko', 'c1', {
        due: '2026-10-13T18:00:00',
        zone: WARSAW,
        priority: 1,
        parent: 'uid-a',
        description: 'Sklep',
      }),
    ).toEqual({
      '@type': 'Task',
      calendarIds: { c1: true },
      title: 'Kupić mleko',
      progress: 'needs-action',
      due: '2026-10-13T18:00:00',
      timeZone: WARSAW,
      priority: 1,
      relatedTo: parentRelation('uid-a'),
      description: 'Sklep',
    });
    expect(newTaskInput('Proste', 'c1', { zone: WARSAW })).toEqual({
      '@type': 'Task',
      calendarIds: { c1: true },
      title: 'Proste',
      progress: 'needs-action',
    });
  });

  it('offers quick due dates and writes a due time', () => {
    expect(dueChoices('2026-10-31')).toEqual([
      { id: 'today', date: '2026-10-31' },
      { id: 'tomorrow', date: '2026-11-01' },
      { id: 'nextWeek', date: '2026-11-07' },
    ]);
    expect(dueAt('2026-10-12', 545)).toBe('2026-10-12T09:05:00');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
