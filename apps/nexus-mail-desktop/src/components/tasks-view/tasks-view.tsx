// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/tasks-view/tasks-view.tsx
// Responsibility:   Implements tasks-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useMemo, useState } from 'react';
import { Button, Dialog, EmptyState, Input, Select, TaskList, Tabs, useToast } from '@nexus-mail/design-system/web';
import {
  calendarZone,
  createTaskList,
  describeError,
  newTask,
  taskListCalendars,
  uiLabels,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import {
  dueDay,
  isDone,
  isTask,
  isTaskOverdue,
  taskPriority,
  type TaskNode,
  taskTree,
  tasksForView,
  type TaskView,
} from '@nexus-mail/domain';
import type { CalendarEvent, EventInput } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { LoadingView } from '../state-views.js';
import { TaskDialog } from '../task-dialog/task-dialog.js';
import './tasks-view.css';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const VIEWS: readonly TaskView[] = ['today', 'upcoming', 'all', 'done'];

export function TasksView() {
  const { collaboration, translator, signedOut } = useApp();
  const planner = collaboration.planner;
  if (!planner) return <EmptyState title={translator.t('errors.moduleUnavailable')} />;
  return <Tasks planner={planner} signedOut={signedOut} />;
}

/** The tasks with their subtasks below them, as rows in the order of the tree. */
function flatten(nodes: readonly TaskNode[], depth = 0): { task: CalendarEvent; depth: number }[] {
  return nodes.flatMap((node) => [{ task: node.task, depth }, ...flatten(node.children, depth + 1)]);
}

function Tasks({
  planner,
  signedOut,
}: {
  planner: NonNullable<ReturnType<typeof useApp>['collaboration']['planner']>;
  signedOut: () => void;
}) {
  const { translator, userSettings, ownAccount, reloadUserSettings } = useApp();
  const t = translator.t;
  const toast = useToast();
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const state = useObservable(planner);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [view, setView] = useState<TaskView>('today');
  const [editing, setEditing] = useState<{ task: CalendarEvent | null } | null>(null);
  const [listFilter, setListFilter] = useState('');
  const [newList, setNewList] = useState<string | null>(null);
  const labels = useMemo(() => uiLabels(translator).tasks, [translator]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const tasks = useMemo(() => state.objects.filter(isTask), [state.objects]);
  // The day of the device as `YYYY-MM-DD`: "today" and "overdue" are decided on it.
  const today = new Date().toLocaleDateString('sv-SE');
  const shownTasks = useMemo(
    () => (listFilter === '' ? tasks : tasks.filter((task) => task.calendarIds[listFilter])),
    [tasks, listFilter],
  );
  const rows = useMemo(
    () => flatten(taskTree(tasksForView(shownTasks, view, today, zone))),
    [shownTasks, view, today, zone],
  );
  const items = rows.map(({ task, depth }) => {
    const day = dueDay(task, zone);
    const priority = taskPriority(task);
    const level: 'high' | 'normal' | 'low' = priority === 'high' ? 'high' : priority === 'low' ? 'low' : 'normal';
    return {
      id: task.id,
      title: `${'– '.repeat(depth)}${task.title}`,
      done: isDone(task),
      overdue: isTaskOverdue(task, today, zone),
      priority: level,
      ...(day
        ? {
            dueLabel: translator.formatDate(
              `${day}T${task.due?.slice(11, 16) ?? '00:00'}`,
              task.showWithoutTime ? 'date' : 'dateTime',
            ),
          }
        : {}),
      ...(task.description ? { note: task.description } : {}),
    };
  });

  // The lists are the calendars the person marked as lists of tasks in the account (as in the webmail).
  const lists = taskListCalendars(state.calendars, userSettings.taskLists);
  const defaultList = lists[0];

  const makeList = async () => {
    if (newList === null || newList.trim() === '') return;
    try {
      await createTaskList(planner, await ownAccount.settings(), userSettings.taskLists, newList);
      reloadUserSettings();
      setNewList(null);
    } catch (error) {
      fail(error);
    }
  };

  const add = async () => {
    if (!defaultList || title.trim() === '') return;
    try {
      await planner.saveEvent(newTask(title, due || null, listFilter === '' ? defaultList.id : listFilter, zone));
      setTitle('');
      setDue('');
    } catch (error) {
      fail(error);
    }
  };

  const toggle = async (id: string) => {
    const task = tasks.find((entry) => entry.id === id);
    if (!task) return;
    try {
      await planner.toggleTask(task, zone);
    } catch (error) {
      fail(error);
    }
  };

  const save = async (input: EventInput, existing: CalendarEvent | null) => {
    await planner.saveEvent(input, existing ?? undefined);
  };

  return (
    <section className="tasks-view" aria-label={t('modules.tasks')}>
      <form
        className="tasks-view-add"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <Input
          label={t('tasks.taskTitle')}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
        />
        <Input
          label={t('tasks.due')}
          type="datetime-local"
          value={due}
          onChange={(event) => {
            setDue(event.target.value);
          }}
        />
        <Button type="submit" variant="primary" disabled={title.trim() === ''}>
          {t('tasks.new')}
        </Button>
        <Button
          disabled={!defaultList}
          onClick={() => {
            setEditing({ task: null });
          }}
        >
          {t('tasks.newDetailed')}
        </Button>
      </form>
      <div className="tasks-view-lists">
        <Select
          label={t('tasks.list')}
          value={listFilter}
          options={[
            { value: '', label: t('tasks.allLists') },
            ...lists.map((list) => ({ value: list.id, label: list.name })),
          ]}
          onChange={(event) => {
            setListFilter(event.target.value);
          }}
        />
        <Button
          onClick={() => {
            setNewList('');
          }}
        >
          {t('tasks.newList')}
        </Button>
      </div>
      <Tabs
        label={t('modules.tasks')}
        value={view}
        onChange={(id) => {
          setView(id as TaskView);
        }}
        tabs={VIEWS.map((entry) => ({
          id: entry,
          label: t(
            entry === 'today'
              ? 'tasks.viewToday'
              : entry === 'upcoming'
                ? 'tasks.viewUpcoming'
                : entry === 'all'
                  ? 'tasks.viewAll'
                  : 'tasks.viewDone',
          ),
          panel: null,
        }))}
      />
      {state.pending > 0 ? <span role="status">{t('offline.pending', { count: state.pending })}</span> : null}
      <div className="tasks-view-list">
        {!state.loaded ? (
          <LoadingView />
        ) : items.length === 0 ? (
          <EmptyState title={t('tasks.emptyView')} />
        ) : (
          <TaskList
            tasks={items}
            labels={labels}
            onToggle={(id) => void toggle(id)}
            onOpen={(id) => {
              const task = tasks.find((entry) => entry.id === id);
              if (task) setEditing({ task });
            }}
          />
        )}
      </div>
      <Dialog
        open={newList !== null}
        onClose={() => {
          setNewList(null);
        }}
        title={t('tasks.newList')}
        closeLabel={t('actions.close')}
        footer={
          <>
            <Button
              onClick={() => {
                setNewList(null);
              }}
            >
              {t('actions.cancel')}
            </Button>
            <Button
              variant="primary"
              disabled={newList === null || newList.trim() === ''}
              onClick={() => {
                void makeList();
              }}
            >
              {t('actions.save')}
            </Button>
          </>
        }
      >
        <Input
          label={t('tasks.listName')}
          value={newList ?? ''}
          onChange={(event) => {
            setNewList(event.target.value);
          }}
        />
      </Dialog>
      {editing && defaultList ? (
        <TaskDialog
          task={editing.task}
          lists={lists}
          defaultListId={listFilter === '' ? defaultList.id : listFilter}
          parents={tasks}
          zone={zone}
          onSave={save}
          onDelete={(task) => planner.removeObject(task.id)}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
