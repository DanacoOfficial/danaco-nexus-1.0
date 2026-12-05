// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/task-editor.test.ts
// Responsibility:   Implements task-editor.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { checkTaskDraft, emptyTaskDraft, taskDraftFromTask, taskFromDraft } from './task-editor.js';

const task = (over: Record<string, unknown> = {}): CalendarEvent =>
  ({ id: 't1', '@type': 'Task', title: 'Zadanie', calendarIds: { list1: true }, ...over }) as unknown as CalendarEvent;

describe('new task', () => {
  it('is empty, in the chosen list, with the day and reminder given', () => {
    expect(emptyTaskDraft('list1')).toEqual({
      title: '',
      description: '',
      dueDate: '',
      dueTime: '',
      priority: 'none',
      listId: 'list1',
      parent: '',
      rule: null,
      reminders: [],
    });
    expect(emptyTaskDraft('list1', '2026-11-06', 30)).toMatchObject({ dueDate: '2026-11-06', reminders: [30] });
  });
});

describe('form from a task', () => {
  it('reads a task due at a time, in the zone of the screen', () => {
    const form = taskDraftFromTask(
      task({
        description: 'Opis',
        due: '2026-11-06T09:30:00',
        timeZone: 'Europe/Warsaw',
        priority: 1,
        relatedTo: { parentUid: { '@type': 'Relation', relation: { parent: true } } },
        recurrenceRule: { frequency: 'weekly' },
        alerts: { a: { trigger: { offset: '-PT15M', relativeTo: 'start' } } },
      }),
      'Europe/Warsaw',
      'fallback',
    );
    expect(form).toEqual({
      title: 'Zadanie',
      description: 'Opis',
      dueDate: '2026-11-06',
      dueTime: '09:30',
      priority: 'high',
      listId: 'list1',
      parent: 'parentUid',
      rule: { frequency: 'weekly' },
      reminders: [15],
    });
  });

  it('leaves the time empty for a task due on a day, and everything empty for a bare task', () => {
    expect(taskDraftFromTask(task({ due: '2026-11-06T00:00:00', showWithoutTime: true }), 'UTC', 'x')).toMatchObject({
      dueDate: '2026-11-06',
      dueTime: '',
    });
    expect(taskDraftFromTask(task({ calendarIds: {} }), 'UTC', 'fallback')).toEqual({
      title: 'Zadanie',
      description: '',
      dueDate: '',
      dueTime: '',
      priority: 'none',
      listId: 'fallback',
      parent: '',
      rule: null,
      reminders: [],
    });
  });
});

describe('checking the form', () => {
  it('does not save a task without a title', () => {
    expect(checkTaskDraft({ ...emptyTaskDraft('l'), title: '   ' })).toBe('title');
    expect(checkTaskDraft({ ...emptyTaskDraft('l'), title: 'Kup chleb' })).toBeNull();
  });
});

describe('task from the form', () => {
  const draft = (over = {}) => ({ ...emptyTaskDraft('list2'), title: ' Zadanie ', ...over });

  it('builds a timed task with priority, parent, series and reminders', () => {
    const input = taskFromDraft(
      draft({
        description: 'Opis',
        dueDate: '2026-11-06',
        dueTime: '09:30',
        priority: 'high',
        parent: 'parentUid',
        rule: { frequency: 'daily' },
        reminders: [10],
      }),
      null,
      'Europe/Warsaw',
    );
    expect(input).toEqual({
      calendarIds: { list2: true },
      '@type': 'Task',
      title: 'Zadanie',
      description: 'Opis',
      progress: 'needs-action',
      priority: 1,
      timeZone: 'Europe/Warsaw',
      showWithoutTime: false,
      recurrenceRule: { frequency: 'daily' },
      relatedTo: { parentUid: { '@type': 'Relation', relation: { parent: true } } },
      alerts: { a1: { '@type': 'Alert', trigger: { '@type': 'OffsetTrigger', offset: '-PT10M', relativeTo: 'start' }, action: 'display' } },
      due: '2026-11-06T09:30:00',
    });
  });

  it('builds a task due on a day and one without a date', () => {
    const onDay = taskFromDraft(draft({ dueDate: '2026-11-06', priority: 'medium' }), null, 'UTC');
    expect(onDay).toMatchObject({ due: '2026-11-06T00:00:00', showWithoutTime: true, timeZone: null, priority: 5, relatedTo: null });
    const undated = taskFromDraft(draft({ reminders: [5] }), task({ due: '2026-01-01T00:00:00', progress: 'in-process' }), 'UTC');
    expect(undated).not.toHaveProperty('due');
    expect(undated).toMatchObject({ alerts: null, showWithoutTime: false, progress: 'in-process', priority: 0 });
    expect(undated).not.toHaveProperty('id');
    expect(taskFromDraft(draft({ dueTime: '08:00' }), null, 'UTC')).toMatchObject({ timeZone: null, showWithoutTime: false });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
