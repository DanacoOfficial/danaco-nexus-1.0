// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/tasks/tasks-page.tsx
// Responsibility:   Implements tasks-page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { Calendar, CalendarEvent, EventInput } from '@nexus-mail/jmap-client';
import {
  dueChoices,
  dueDay,
  instantToLocal,
  isDone,
  isTask,
  isTaskOverdue,
  newTaskInput,
  parentUid,
  taskPriority,
  type TaskNode,
  tasksForView,
  taskTree,
  type TaskView,
} from '@nexus-mail/domain';
import { useState, useSyncExternalStore } from 'react';
import type { CalendarController } from '@nexus-mail/client-core';
import { type Route, TASK_VIEWS } from '../../client/route';
import type { MessageKey } from '../../i18n/messages';
import { dayLabel } from '../calendar/format';
import { EmptyState, ModuleError, ModuleSkeleton, OfflineNotice } from '../module-states';
import { TaskDialog } from './task-dialog';
import { Dialog } from '../dialog';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

export interface TasksPageProps {
  t: Record<MessageKey, string>;
  locale: string;
  zone: string;
  controller: CalendarController;
  route: Route;
  navigate: (route: Route) => void;
  taskLists: readonly string[];
  defaultReminder: number | null;
  /** Remembers which calendars serve as task lists. */
  setTaskLists: (ids: string[]) => Promise<void>;
  onToast: (text: string) => void;
}

/** Tasks: the views Today, Upcoming, All and Done, the lists, subtasks, and quick entry with a due date. */
export function TasksPage(props: TasksPageProps) {
  const { t, locale, zone, controller, route } = props;
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
  const [text, setText] = useState('');
  const [due, setDue] = useState<string | null>(null);
  const [editing, setEditing] = useState<CalendarEvent | 'new' | null>(null);
  const [listFilter, setListFilter] = useState<string | null>(null);
  const [newList, setNewList] = useState(false);
  const [listName, setListName] = useState('');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  if (!state.loaded) return <ModuleSkeleton t={t} label={t.tasks} />;

  const today = instantToLocal(new Date(), zone).slice(0, 10);
  const listIds = new Set(props.taskLists);
  const lists: Calendar[] = state.calendars.filter((calendar) => listIds.has(calendar.id));
  const fallback = state.calendars.find((calendar) => calendar.isDefault) ?? state.calendars[0];
  const usable: Calendar[] = lists.length > 0 ? lists : fallback ? [fallback] : [];
  const defaultList = usable[0];
  const all = state.objects.filter(isTask);
  const inList = (task: CalendarEvent) => listFilter === null || Boolean(task.calendarIds[listFilter]);
  const view = route.taskView;
  const shown = tasksForView(all.filter(inList), view, today, zone);
  const uids = new Set(shown.map((task) => task.uid));
  const top = taskTree(shown).filter((node) => {
    const parent = parentUid(node.task);
    return !parent || !uids.has(parent);
  });
  const counts = Object.fromEntries(
    TASK_VIEWS.map((entry) => [entry, tasksForView(all.filter(inList), entry, today, zone).length]),
  );

  async function guarded(action: () => Promise<void>) {
    try {
      await action();
    } catch {
      props.onToast(t.saveFailed);
    }
  }

  async function add() {
    const title = text.trim();
    if (!title || !defaultList) return;
    const list = listFilter ?? defaultList.id;
    await controller.saveEvent(
      newTaskInput(title, list, { zone, ...(due ? { due: `${due}T00:00:00` } : {}) }),
    );
    setText('');
    setDue(null);
  }

  const row = (node: TaskNode, depth: number): React.ReactNode => {
    const task = node.task;
    const done = isDone(task);
    const day = dueDay(task, zone);
    const late = isTaskOverdue(task, today, zone);
    const priority = taskPriority(task);
    const open = expanded.has(task.id);
    const subtasks = all.filter((entry) => parentUid(entry) === task.uid && entry.uid);
    const finished = subtasks.filter(isDone).length;
    return (
      <li key={task.id} style={{ paddingLeft: `${String(depth * 1.5)}rem` }}>
        <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-hover">
          <input
            type="checkbox"
            aria-label={`${done ? t.taskReopen : t.taskComplete}: ${task.title}`}
            checked={task.progress === 'completed'}
            onChange={() => {
              void guarded(() => controller.toggleTask(task, zone));
            }}
          />
          <button
            type="button"
            className="flex min-w-0 flex-1 flex-col text-left"
            onClick={() => {
              setEditing(task);
            }}
          >
            <span className={`truncate ${done ? 'text-muted line-through' : 'font-medium'}`}>
              {task.title}
            </span>
            <span className="flex flex-wrap gap-x-3 text-xs text-muted">
              {day ? (
                <span className={late ? 'font-semibold text-danger' : ''}>
                  {late ? `${t.taskOverdue}: ` : ''}
                  {dayLabel(day, locale, 'short')}
                </span>
              ) : null}
              {priority !== 'none' ? <span>{t[`taskPriority_${priority}` as MessageKey]}</span> : null}
              {task.recurrenceRule ? <span>{t.taskRepeats}</span> : null}
              {subtasks.length > 0 ? (
                <span>
                  {t.taskSubtasksDone
                    .replace('{done}', String(finished))
                    .replace('{count}', String(subtasks.length))}
                </span>
              ) : null}
            </span>
          </button>
          {subtasks.length > 0 ? (
            <button
              type="button"
              aria-expanded={open}
              aria-label={t.taskSubtasks}
              className="rounded px-2 hover:bg-hover"
              onClick={() => {
                const next = new Set(expanded);
                if (open) next.delete(task.id);
                else next.add(task.id);
                setExpanded(next);
              }}
            >
              {open ? '▾' : '▸'}
            </button>
          ) : null}
        </div>
        {open ? <ul>{node.children.map((child) => row(child, depth + 1))}</ul> : null}
      </li>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <nav
        aria-label={t.tasks}
        className="flex shrink-0 flex-col gap-4 overflow-y-auto border-b border-line p-3 lg:w-64 lg:border-r lg:border-b-0"
      >
        <ul className="flex flex-col gap-0.5">
          {TASK_VIEWS.map((entry: TaskView) => (
            <li key={entry}>
              <button
                type="button"
                aria-current={view === entry ? 'page' : undefined}
                className={`flex w-full justify-between rounded-lg px-3 py-2 text-left hover:bg-hover ${view === entry ? 'bg-selected font-semibold' : ''}`}
                onClick={() => {
                  props.navigate({ ...route, taskView: entry });
                }}
              >
                <span>{t[`taskView_${entry}` as MessageKey]}</span>
                <span className="text-muted">{counts[entry]}</span>
              </button>
            </li>
          ))}
        </ul>
        <section className="flex flex-col gap-1">
          <h2 className="px-3 font-semibold">{t.taskLists}</h2>
          <ul className="flex flex-col gap-0.5">
            <li>
              <button
                type="button"
                aria-pressed={listFilter === null}
                className={`w-full rounded-lg px-3 py-1.5 text-left hover:bg-hover ${listFilter === null ? 'bg-selected' : ''}`}
                onClick={() => {
                  setListFilter(null);
                }}
              >
                {t.taskAllLists}
              </button>
            </li>
            {usable.map((list) => (
              <li key={list.id}>
                <button
                  type="button"
                  aria-pressed={listFilter === list.id}
                  className={`w-full rounded-lg px-3 py-1.5 text-left hover:bg-hover ${listFilter === list.id ? 'bg-selected' : ''}`}
                  onClick={() => {
                    setListFilter(list.id);
                  }}
                >
                  {lists.length === 0 ? t.tasks : list.name}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={!state.online}
            className="self-start rounded-lg px-3 py-1.5 text-accent hover:bg-hover disabled:text-muted"
            onClick={() => {
              setNewList(true);
            }}
          >
            {t.taskListNew}
          </button>
        </section>
      </nav>
      <section
        aria-label={t[`taskView_${view}` as MessageKey]}
        className="flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <OfflineNotice t={t} pending={state.pending} online={state.online} />
        {state.failed ? <ModuleError t={t} onRetry={() => void controller.sync()} /> : null}
        <form
          className="flex flex-wrap items-center gap-2 border-b border-line p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void guarded(add);
          }}
        >
          <input
            aria-label={t.taskTitle}
            placeholder={t.taskAddPlaceholder}
            className={`${field} min-w-0 flex-1`}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          {dueChoices(today).map((choice) => (
            <button
              key={choice.id}
              type="button"
              aria-pressed={due === choice.date}
              className={`rounded-full border px-3 py-1.5 ${due === choice.date ? 'border-accent bg-accent text-on-accent' : 'border-line hover:bg-hover'}`}
              onClick={() => {
                setDue(due === choice.date ? null : choice.date);
              }}
            >
              {t[`due_${choice.id}` as MessageKey]}
            </button>
          ))}
          <button
            type="submit"
            disabled={!defaultList}
            className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
          >
            {t.addTask}
          </button>
        </form>
        {top.length === 0 ? (
          <EmptyState title={t.noTasks} hint={t[`taskEmpty_${view}` as MessageKey]} />
        ) : (
          <ul className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
            {top.map((node) => row(node, 0))}
          </ul>
        )}
      </section>
      {editing && defaultList ? (
        <TaskDialog
          t={t}
          locale={locale}
          zone={zone}
          task={editing === 'new' ? null : editing}
          lists={usable}
          defaultListId={defaultList.id}
          parents={all}
          defaultReminder={props.defaultReminder}
          onClose={() => {
            setEditing(null);
          }}
          onSave={(input: EventInput, existing) => controller.saveEvent(input, existing ?? undefined)}
          onDelete={(task) => controller.removeObject(task.id)}
        />
      ) : null}
      {newList ? (
        <Dialog
          title={t.taskListNew}
          closeLabel={t.close}
          onClose={() => {
            setNewList(false);
          }}
        >
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!listName.trim()) return;
              void guarded(async () => {
                const id = await controller.createCalendar(listName.trim(), 'teal');
                await props.setTaskLists([...props.taskLists, id]);
                setListName('');
                setNewList(false);
              });
            }}
          >
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.taskListName}</span>
              <input
                data-autofocus
                className={field}
                value={listName}
                onChange={(event) => {
                  setListName(event.target.value);
                }}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg px-4 py-2 hover:bg-hover"
                onClick={() => {
                  setNewList(false);
                }}
              >
                {t.cancel}
              </button>
              <button type="submit" className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
                {t.save}
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
