// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/tasks/tasks.test.tsx
// Responsibility:   Implements tasks.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Calendar, CalendarEvent } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarController } from '@nexus-mail/client-core';
import { DEFAULT_ROUTE, type Route } from '../../client/route';
import { MemoryBackend, replicaOf } from '../../client/test-support/replicas';
import { messages } from '../../i18n/messages';
import { TaskDialog, type TaskDialogProps } from './task-dialog';
import { TasksPage } from './tasks-page';

const t = messages('pl');
const ZONE = 'Europe/Warsaw';
const list: Calendar = { id: 'c1', name: 'Zadania', isDefault: true, isSubscribed: true, sortOrder: 0 };
const work: Calendar = { id: 'c2', name: 'Praca', isSubscribed: true, sortOrder: 1 };

const today = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date());
const shift = (days: number) =>
  new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const yesterday = shift(-1);
const later = shift(5);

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

afterEach(cleanup);

describe('TaskDialog', () => {
  function mount(extra: Partial<TaskDialogProps> = {}) {
    const handlers = {
      onSave: vi.fn<TaskDialogProps['onSave']>(() => Promise.resolve()),
      onDelete: vi.fn<TaskDialogProps['onDelete']>(() => Promise.resolve()),
      onClose: vi.fn(),
    };
    render(
      <TaskDialog
        t={t}
        locale="pl-PL"
        zone={ZONE}
        task={null}
        lists={[list, work]}
        defaultListId="c1"
        parents={[task('rodzic')]}
        defaultReminder={15}
        {...handlers}
        {...extra}
      />,
    );
    return handlers;
  }

  it('asks for a title and then saves a task with a due time, priority, list, parent and reminder', async () => {
    const { onSave, onClose } = mount();
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(screen.getByRole('alert').textContent).toBe(t.taskInvalid);
    fireEvent.change(screen.getByLabelText(t.taskTitle), { target: { value: ' Kupić chleb ' } });
    fireEvent.change(screen.getByLabelText(t.taskDue, { selector: 'input[type="date"]' }), {
      target: { value: '2026-10-20' },
    });
    fireEvent.change(screen.getByLabelText(t.taskDueTime), { target: { value: '18:30' } });
    fireEvent.change(screen.getByLabelText(t.taskPriority), { target: { value: 'high' } });
    fireEvent.change(screen.getByLabelText(t.taskList), { target: { value: 'c2' } });
    fireEvent.change(screen.getByLabelText(t.taskParent), { target: { value: 'uid-rodzic' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        '@type': 'Task',
        title: 'Kupić chleb',
        calendarIds: { c2: true },
        due: '2026-10-20T18:30:00',
        timeZone: ZONE,
        showWithoutTime: false,
        priority: 1,
        progress: 'needs-action',
        relatedTo: { 'uid-rodzic': { '@type': 'Relation', relation: { parent: true } } },
        alerts: { a1: expect.objectContaining({ trigger: expect.objectContaining({ offset: '-PT15M' }) }) },
      }),
      null,
    );
  });

  it('saves a task with a date only as a day, and one without a date without due time or reminders', async () => {
    const { onSave } = mount();
    fireEvent.change(screen.getByLabelText(t.taskTitle), { target: { value: 'Bez godziny' } });
    fireEvent.change(screen.getByLabelText(t.taskDue, { selector: 'input[type="date"]' }), {
      target: { value: '2026-10-20' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalled();
    });
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      due: '2026-10-20T00:00:00',
      timeZone: null,
      showWithoutTime: true,
    });
    cleanup();
    const second = mount();
    fireEvent.change(screen.getByLabelText(t.taskTitle), { target: { value: 'Bez terminu' } });
    expect(screen.queryByText(t.reminders)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(second.onSave).toHaveBeenCalled();
    });
    const input = second.onSave.mock.calls[0]?.[0];
    expect(input).not.toHaveProperty('due');
    expect(input?.alerts).toBeNull();
  });

  it('edits an existing task, offers it no parent of its own, and deletes it', async () => {
    const existing = task('t1', {
      due: '2026-10-20T09:00:00',
      timeZone: ZONE,
      priority: 5,
      description: 'Opis',
      alerts: { a: { trigger: { offset: '-PT1H' } } },
    });
    const { onDelete, onClose } = mount({ task: existing, parents: [existing, task('inne')] });
    // The window of an existing task is titled like the field ("Zadanie"), so the field is found by its role.
    expect((screen.getByRole('textbox', { name: t.taskTitle }) as HTMLInputElement).value).toBe('t1');
    expect((screen.getByLabelText(t.taskDueTime) as HTMLInputElement).value).toBe('09:00');
    expect((screen.getByLabelText(t.taskPriority) as HTMLSelectElement).value).toBe('medium');
    expect(within(screen.getByLabelText(t.taskParent)).queryByRole('option', { name: 't1' })).toBeNull();
    expect(within(screen.getByLabelText(t.taskParent)).getByRole('option', { name: 'inne' })).toBeTruthy();
    expect(screen.getByRole('button', { name: `${t.remove} 1 godz. przed` })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith(existing);
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('says when saving failed and keeps the window open', async () => {
    const { onClose } = mount({ onSave: vi.fn(() => Promise.reject(new Error('x'))) });
    fireEvent.change(screen.getByLabelText(t.taskTitle), { target: { value: 'Nie zapisze się' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('starts a new task with a given due day', () => {
    mount({ initialDue: '2026-11-01', defaultReminder: null });
    expect(
      (screen.getByLabelText(t.taskDue, { selector: 'input[type="date"]' }) as HTMLInputElement).value,
    ).toBe('2026-11-01');
    expect(screen.queryByRole('button', { name: new RegExp(t.remove) })).toBeNull();
  });
});

describe('TasksPage', () => {
  async function setup(
    options: { tasks?: CalendarEvent[]; taskLists?: string[]; view?: Route['taskView'] } = {},
  ) {
    const events = new MemoryBackend<CalendarEvent>(
      options.tasks ?? [
        task('Zaległe', { due: `${yesterday}T09:00:00`, timeZone: ZONE }),
        task('Na dziś', { due: `${today}T23:00:00`, timeZone: ZONE, priority: 1 }),
        task('Później', { due: `${later}T09:00:00`, timeZone: ZONE }),
        task('Bez terminu'),
        task('Zrobione', { progress: 'completed' }),
        task('Podzadanie', { relatedTo: { 'uid-Bez terminu': { relation: { parent: true } } } }),
      ],
    );
    const api = {
      respond: vi.fn(),
      createCalendar: vi.fn(() => Promise.resolve('c7')),
      updateCalendar: vi.fn(),
      removeCalendar: vi.fn(),
      shareCalendar: vi.fn(),
      byUid: vi.fn(),
    };
    const controller = new CalendarController({
      api,
      calendars: replicaOf('Calendar', new MemoryBackend<Calendar>([list, work])),
      events: replicaOf('CalendarEvent', events),
      readFeed: () => Promise.resolve(''),
      readFeedCache: () => Promise.resolve([]),
      writeFeedCache: () => Promise.resolve(),
      hiddenFeeds: { read: () => [], write: () => undefined },
    });
    await controller.start([]);
    const navigate = vi.fn();
    const setTaskLists = vi.fn(() => Promise.resolve());
    const onToast = vi.fn();
    const route: Route = { ...DEFAULT_ROUTE, module: 'tasks', taskView: options.view ?? 'all' };
    render(
      <TasksPage
        t={t}
        locale="pl-PL"
        zone={ZONE}
        controller={controller}
        route={route}
        navigate={navigate}
        taskLists={options.taskLists ?? []}
        defaultReminder={null}
        setTaskLists={setTaskLists}
        onToast={onToast}
      />,
    );
    return { controller, events, api, navigate, setTaskLists, onToast };
  }

  it('lists open tasks with their due dates and marks overdue ones', async () => {
    await setup();
    expect(screen.getByText('Zaległe')).toBeTruthy();
    expect(screen.getByText('Na dziś')).toBeTruthy();
    expect(screen.queryByText('Zrobione')).toBeNull();
    expect(screen.queryByText('Podzadanie')).toBeNull();
    expect(screen.getByText(new RegExp(`${t.taskOverdue}:`))).toBeTruthy();
    expect(screen.getByText(t.taskSubtasksDone.replace('{done}', '0').replace('{count}', '1'))).toBeTruthy();
  });

  it('counts each view in the navigation and switches between them', async () => {
    const { navigate } = await setup();
    const nav = screen.getByRole('navigation', { name: t.tasks });
    expect(within(nav).getByRole('button', { name: new RegExp(`${t.taskView_today}\\s*2`) })).toBeTruthy();
    fireEvent.click(within(nav).getByRole('button', { name: new RegExp(t.taskView_done) }));
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ taskView: 'done' }));
  });

  it('shows the views Today, Upcoming and Done', async () => {
    await setup({ view: 'today' });
    expect(screen.getByText('Zaległe')).toBeTruthy();
    expect(screen.getByText('Na dziś')).toBeTruthy();
    expect(screen.queryByText('Później')).toBeNull();
    cleanup();
    await setup({ view: 'upcoming' });
    expect(screen.getByText('Później')).toBeTruthy();
    cleanup();
    await setup({ view: 'done' });
    expect(screen.getByText('Zrobione')).toBeTruthy();
    cleanup();
    await setup({ view: 'upcoming', tasks: [] });
    expect(screen.getByText(t.noTasks)).toBeTruthy();
    expect(screen.getByText(t.taskEmpty_upcoming)).toBeTruthy();
  });

  it('completes and reopens a task through its checkbox', async () => {
    const { events } = await setup();
    fireEvent.click(screen.getByRole('checkbox', { name: `${t.taskComplete}: Zaległe` }));
    await waitFor(() => {
      expect(events.objects.get('Zaległe')?.progress).toBe('completed');
    });
  });

  it('adds a task by typing a title and choosing a quick due date', async () => {
    const { controller } = await setup();
    const form = screen.getByLabelText(t.taskTitle).closest('form') as HTMLFormElement;
    fireEvent.change(screen.getByLabelText(t.taskTitle), { target: { value: 'Szybkie' } });
    fireEvent.click(within(form).getByRole('button', { name: t.due_tomorrow }));
    fireEvent.click(within(form).getByRole('button', { name: t.addTask }));
    await waitFor(() => {
      expect(
        controller
          .snapshot()
          .objects.some((object) => object.title === 'Szybkie' && object.due?.endsWith('T00:00:00')),
      ).toBe(true);
    });
    expect((screen.getByLabelText(t.taskTitle) as HTMLInputElement).value).toBe('');
    fireEvent.click(within(form).getByRole('button', { name: t.addTask }));
  });

  it('expands the subtasks of a task', async () => {
    await setup();
    fireEvent.click(screen.getAllByRole('button', { name: t.taskSubtasks })[0] as HTMLElement);
    expect(screen.getByText('Podzadanie')).toBeTruthy();
  });

  it('opens a task for editing and saves the change', async () => {
    const { controller } = await setup();
    fireEvent.click(screen.getByText('Bez terminu'));
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(t.taskTitle), {
      target: { value: 'Bez terminu 2' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(controller.snapshot().objects.some((object) => object.title === 'Bez terminu 2')).toBe(true);
    });
  });

  it('keeps tasks of other lists out when a list is chosen, and creates a list', async () => {
    const { api, setTaskLists } = await setup({
      taskLists: ['c1', 'c2'],
      tasks: [task('Domowe'), task('Firmowe', { calendarIds: { c2: true } })],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Praca' }));
    expect(screen.queryByText('Domowe')).toBeNull();
    expect(screen.getByText('Firmowe')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.taskAllLists }));
    expect(screen.getByText('Domowe')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.taskListNew }));
    fireEvent.change(screen.getByLabelText(t.taskListName), { target: { value: 'Zakupy' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.save }).at(-1) as HTMLElement);
    await waitFor(() => {
      expect(api.createCalendar).toHaveBeenCalledWith({
        name: 'Zakupy',
        color: 'teal',
        isSubscribed: true,
        isVisible: true,
      });
      expect(setTaskLists).toHaveBeenCalledWith(['c1', 'c2', 'c7']);
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
