// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/task-dialog/task-dialog.test.tsx
// Responsibility:   Implements task-dialog.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Calendar, CalendarEvent, EventInput } from '@nexus-mail/jmap-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { button, cleanup, click, control, enter, has, hasButton, render, settle, t } from '../../test-support/dom.js';
import { TaskDialog, type TaskDialogProps } from './task-dialog.js';

const lists = [
  { id: 'l1', name: 'Zadania' },
  { id: 'l2', name: 'Dom' },
] as unknown as Calendar[];

const task = (over: Record<string, unknown> = {}): CalendarEvent =>
  ({ id: 't1', uid: 'u1', '@type': 'Task', title: 'Kup chleb', calendarIds: { l1: true }, ...over }) as unknown as CalendarEvent;

function props(over: Partial<TaskDialogProps> = {}) {
  const handlers = {
    onSave: vi.fn((_input: EventInput, _existing: CalendarEvent | null) => Promise.resolve()),
    onDelete: vi.fn((_task: CalendarEvent) => Promise.resolve()),
    onClose: vi.fn(),
  };
  const value: TaskDialogProps = { task: null, lists, defaultListId: 'l1', parents: [], zone: 'Europe/Warsaw', ...handlers, ...over };
  return { value, handlers };
}

const show = (value: TaskDialogProps) => render(<TaskDialog {...value} />);

afterEach(async () => {
  await cleanup();
});

describe('new task', () => {
  it('asks for a title before it saves, and clears the message when the person types', async () => {
    const { value, handlers } = props();
    await show(value);
    expect(has(t('tasks.new'))).toBe(true);
    expect(hasButton(t('tasks.delete'))).toBe(false);
    await click(button(t('actions.save')));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('tasks.titleRequired'));
    expect(handlers.onSave).not.toHaveBeenCalled();
    await enter(control(t('tasks.taskTitle')), 'Zadzwonić');
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('saves what the form says, with a due day and time, a priority, a list and a parent task', async () => {
    const parent = task({ id: 'p1', uid: 'parent-uid', title: 'Projekt' });
    const itself = task({ id: 'x', uid: 'x-uid', title: 'Inne' });
    const { value, handlers } = props({ parents: [parent, itself, task({ id: 'nouid', uid: undefined, title: 'Bez uid' })], initialDue: '2026-11-10' });
    await show(value);
    expect((control(t('tasks.dueDate')) as HTMLInputElement).value).toBe('2026-11-10');
    await enter(control(t('tasks.taskTitle')), 'Zadzwonić');
    await enter(control(t('tasks.description')), 'Do Anny');
    await enter(control(t('tasks.dueTime')), '09:30');
    await enter(control(t('tasks.priority')), 'high');
    await enter(control(t('tasks.listChoice')), 'l2');
    await enter(control(t('tasks.parent')), 'parent-uid');
    const parentChoices = [...(control(t('tasks.parent')) as HTMLSelectElement).options].map((option) => option.text);
    expect(parentChoices).toEqual([t('tasks.noParent'), 'Projekt', 'Inne']);
    await click(button(t('actions.save')));
    await settle();
    const [input, existing] = handlers.onSave.mock.calls[0]!;
    expect(input).toMatchObject({
      title: 'Zadzwonić',
      description: 'Do Anny',
      due: '2026-11-10T09:30:00',
      priority: 1,
      calendarIds: { l2: true },
      relatedTo: { 'parent-uid': { relation: { parent: true } } },
    });
    expect(existing).toBeNull();
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  it('has no time and no repeating or reminders without a due day, and clears the time with the day', async () => {
    const { value } = props();
    await show(value);
    expect((control(t('tasks.dueTime')) as HTMLInputElement).disabled).toBe(true);
    expect(has(t('reminders.title'))).toBe(false);
    await enter(control(t('tasks.dueDate')), '2026-11-12');
    expect((control(t('tasks.dueTime')) as HTMLInputElement).disabled).toBe(false);
    expect(has(t('reminders.title'))).toBe(true);
    await enter(control(t('tasks.dueTime')), '08:00');
    await enter(control(t('tasks.dueDate')), '');
    expect((control(t('tasks.dueTime')) as HTMLInputElement).value).toBe('');
  });

  it('repeats and reminds a task that has a due day', async () => {
    const { value, handlers } = props({ initialDue: '2026-11-10' });
    await show(value);
    await enter(control(t('tasks.taskTitle')), 'Cykl');
    await enter(control(t('calendar.repeat')), 'daily');
    await enter(control(t('reminders.add')), '15');
    await click(button(t('actions.save')));
    await settle();
    const [input] = handlers.onSave.mock.calls[0]!;
    expect(input.recurrenceRule).toMatchObject({ frequency: 'daily' });
    expect(Object.keys(input.alerts ?? {})).toHaveLength(1);
  });

  it('has no list to choose with one list, and closes without saving', async () => {
    const { value, handlers } = props({ lists: [lists[0]!] });
    await show(value);
    expect(has(t('tasks.listChoice'))).toBe(false);
    await click(button(t('actions.cancel')));
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  it('says saving failed and lets the person try again', async () => {
    const { value, handlers } = props();
    handlers.onSave.mockRejectedValueOnce(new Error('server'));
    await show(value);
    await enter(control(t('tasks.taskTitle')), 'X');
    await click(button(t('actions.save')));
    await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('tasks.saveFailed'));
    expect(handlers.onClose).not.toHaveBeenCalled();
  });
});

describe('existing task', () => {
  it('shows what is stored, saves it laid over the stored task and can delete it', async () => {
    const stored = task({ description: 'Ser', due: '2026-11-10T00:00:00', showWithoutTime: true, priority: 5 });
    const { value, handlers } = props({ task: stored });
    await show(value);
    expect(has(t('tasks.edit'))).toBe(true);
    expect((control(t('tasks.taskTitle')) as HTMLInputElement).value).toBe('Kup chleb');
    expect((control(t('tasks.priority')) as HTMLSelectElement).value).toBe('medium');
    await click(button(t('actions.save')));
    await settle();
    expect(handlers.onSave.mock.calls[0]![1]).toBe(stored);
    await cleanup();
    const second = props({ task: stored });
    await show(second.value);
    await click(button(t('tasks.delete')));
    await settle();
    expect(second.handlers.onDelete).toHaveBeenCalledWith(stored);
    expect(second.handlers.onClose).toHaveBeenCalled();
  });

  it('says deleting failed', async () => {
    const stored = task();
    const { value, handlers } = props({ task: stored });
    handlers.onDelete.mockRejectedValueOnce(new Error('server'));
    await show(value);
    await click(button(t('tasks.delete')));
    await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(t('tasks.saveFailed'));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
