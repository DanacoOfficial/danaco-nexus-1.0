// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/(tabs)/tasks.tsx
// Responsibility:   Implements tasks.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  Button,
  Chip,
  Dialog,
  EmptyState,
  Input,
  type NativeTheme,
  TaskList,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  calendarZone,
  type CalendarController,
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
import { Screen } from '../../components/screen';
import { ConnectionNotice } from '../../components/connection-notice';
import { LoadingState } from '../../components/states';
import { TaskEditor } from '../../components/task-editor';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  return {
    add: {
      gap: theme.space[3],
      padding: theme.space[4],
      borderBottomWidth: 1,
      borderBottomColor: theme.color.border,
    },
    row: { flexDirection: 'row', gap: theme.space[2], flexWrap: 'wrap' },
    views: { flexDirection: 'row', gap: theme.space[2], padding: theme.space[3] },
    list: { flex: 1, padding: theme.space[3] },
  } as const;
}

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const VIEWS: readonly TaskView[] = ['today', 'upcoming', 'all', 'done'];

export default function TasksScreen() {
  const { collaboration } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const planner = collaboration.planner;
  if (!planner) return <EmptyState title={t('errors.moduleUnavailable')} />;
  return <Tasks planner={planner} />;
}

/** The tasks with their subtasks below them, as rows in the order of the tree. */
function flatten(nodes: readonly TaskNode[], depth = 0): { task: CalendarEvent; depth: number }[] {
  return nodes.flatMap((node) => [{ task: node.task, depth }, ...flatten(node.children, depth + 1)]);
}

function Tasks({ planner }: { planner: CalendarController }) {
  const styles = useStyles(createStyles);
  const toast = useToast();
  const { translator } = useUi();
  const { userSettings, ownAccount, reloadUserSettings } = useAccount();
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const t = translator.t;
  const state = useObservable(planner);
  const [title, setTitle] = useState('');
  const [view, setView] = useState<TaskView>('today');
  const [editing, setEditing] = useState<{ task: CalendarEvent | null } | null>(null);
  const [listFilter, setListFilter] = useState('');
  const [newList, setNewList] = useState<string | null>(null);
  const tasks = useMemo(() => state.objects.filter(isTask), [state.objects]);
  const labels = useMemo(() => uiLabels(translator).tasks, [translator]);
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

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const add = async () => {
    if (!defaultList || title.trim() === '') return;
    try {
      await planner.saveEvent(newTask(title, null, listFilter === '' ? defaultList.id : listFilter, zone));
      setTitle('');
    } catch (error) {
      fail(error);
    }
  };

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

  const viewTitle: Record<TaskView, string> = {
    today: t('tasks.viewToday'),
    upcoming: t('tasks.viewUpcoming'),
    all: t('tasks.viewAll'),
    done: t('tasks.viewDone'),
  };

  return (
    <Screen>
      <ConnectionNotice />
      <View style={styles.add}>
        <Input label={t('tasks.taskTitle')} value={title} onChangeText={setTitle} />
        <View style={styles.row}>
          <Button
            title={t('tasks.new')}
            variant="primary"
            disabled={title.trim() === ''}
            onPress={() => void add()}
          />
          <Button
            title={t('tasks.newDetailed')}
            disabled={!defaultList}
            onPress={() => {
              setEditing({ task: null });
            }}
          />
        </View>
      </View>
      <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={styles.views} accessibilityLabel={t('tasks.list')}>
        <Chip
          title={t('tasks.allLists')}
          selected={listFilter === ''}
          onPress={() => {
            setListFilter('');
          }}
        />
        {lists.map((list) => (
          <Chip
            key={list.id}
            title={list.name}
            selected={listFilter === list.id}
            onPress={() => {
              setListFilter(list.id);
            }}
          />
        ))}
        <Button
          title={t('tasks.newList')}
          size="sm"
          onPress={() => {
            setNewList('');
          }}
        />
      </ScrollView>
      <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={styles.views}>
        {VIEWS.map((entry) => (
          <Chip
            key={entry}
            title={viewTitle[entry]}
            selected={view === entry}
            onPress={() => {
              setView(entry);
            }}
          />
        ))}
      </ScrollView>
      <View style={styles.list}>
        {!state.loaded ? (
          <LoadingState />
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
      </View>
      <Dialog
        visible={newList !== null}
        onClose={() => {
          setNewList(null);
        }}
        title={t('tasks.newList')}
        closeLabel={t('actions.close')}
        footer={
          <View style={styles.row}>
            <Button
              title={t('actions.cancel')}
              onPress={() => {
                setNewList(null);
              }}
            />
            <Button
              title={t('actions.save')}
              variant="primary"
              disabled={newList === null || newList.trim() === ''}
              onPress={() => void makeList()}
            />
          </View>
        }
      >
        <Input label={t('tasks.listName')} value={newList ?? ''} onChangeText={setNewList} />
      </Dialog>
      {editing && defaultList ? (
        <TaskEditor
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
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
