// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/task-editor.tsx
// Responsibility:   Implements task-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { Button, Dialog, Input, type NativeTheme, Select, useStyles } from '@nexus-mail/design-system/native-ui';
import {
  checkTaskDraft,
  emptyTaskDraft,
  TASK_PRIORITIES,
  type TaskDraft,
  taskDraftFromTask,
  taskFromDraft,
  toLocalString,
} from '@nexus-mail/client-core';
import type { Calendar, CalendarEvent, EventInput } from '@nexus-mail/jmap-client';
import { useUi } from '../runtime/ui-context';
import { DateTimeField } from './date-time-field';
import { RemindersField } from './reminders-field';
import { RepeatField } from './repeat-field';

export interface TaskEditorProps {
  /** The task to edit; null for a new one. */
  task: CalendarEvent | null;
  lists: readonly Calendar[];
  defaultListId: string;
  /** Tasks this one may be placed under (its own subtasks and itself are left out here). */
  parents: readonly CalendarEvent[];
  zone: string;
  onSave: (input: EventInput, existing: CalendarEvent | null) => Promise<void>;
  onDelete: (task: CalendarEvent) => Promise<void>;
  onClose: () => void;
}

function createStyles(theme: NativeTheme) {
  return {
    form: { gap: theme.space[3], padding: theme.space[4] },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.space[3] },
    label: { flex: 1, color: theme.color.text, fontFamily: theme.fontFamily, fontSize: theme.fontSize.md },
    problem: { color: theme.color.textDanger, fontFamily: theme.fontFamily, fontSize: theme.fontSize.md },
    footer: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] },
  } as const;
}

/** The window of a task: title, notes, due day and time, priority, list, parent task, repeating and reminders. */
export function TaskEditor(props: TaskEditorProps) {
  const { task, zone } = props;
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const t = translator.t;
  const [draft, setDraft] = useState<TaskDraft>(() =>
    task ? taskDraftFromTask(task, zone, props.defaultListId) : emptyTaskDraft(props.defaultListId),
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const change = (patch: Partial<TaskDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setProblem(null);
  };
  const dueValue = draft.dueDate ? new Date(`${draft.dueDate}T${draft.dueTime || '09:00'}:00`) : new Date();
  const priorityLabel: Record<(typeof TASK_PRIORITIES)[number], string> = {
    none: t('tasks.priorityNone'),
    low: t('tasks.priorityLow'),
    medium: t('tasks.priorityMedium'),
    high: t('tasks.priorityHigh'),
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
      props.onClose();
    } catch {
      setProblem(t('tasks.saveFailed'));
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible
      onClose={props.onClose}
      title={task ? t('tasks.edit') : t('tasks.new')}
      closeLabel={t('actions.close')}
      dismissOnBackdrop={false}
      footer={
        <View style={styles.footer}>
          {task ? (
            <Button
              title={t('tasks.delete')}
              variant="danger"
              disabled={busy}
              onPress={() => {
                void run(() => props.onDelete(task));
              }}
            />
          ) : null}
          <Button title={t('actions.cancel')} onPress={props.onClose} />
          <Button
            title={t('actions.save')}
            variant="primary"
            loading={busy}
            onPress={() => {
              if (checkTaskDraft(draft) !== null) {
                setProblem(t('tasks.titleRequired'));
                return;
              }
              void run(() => props.onSave(taskFromDraft(draft, task, zone), task));
            }}
          />
        </View>
      }
    >
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Input label={t('tasks.taskTitle')} value={draft.title} onChangeText={(title) => { change({ title }); }} />
        <Input
          label={t('tasks.description')}
          value={draft.description}
          multiline
          onChangeText={(description) => {
            change({ description });
          }}
        />
        {draft.dueDate ? (
          <>
            <DateTimeField
              label={t('tasks.due')}
              value={dueValue}
              dateOnly={draft.dueTime === ''}
              onChange={(picked) => {
                const local = toLocalString(picked);
                change({ dueDate: local.slice(0, 10), dueTime: draft.dueTime === '' ? '' : local.slice(11, 16) });
              }}
            />
            <View style={styles.row}>
              <Switch
                value={draft.dueTime === ''}
                onValueChange={(onlyDay) => {
                  change({ dueTime: onlyDay ? '' : '09:00' });
                }}
              />
              <Text style={styles.label}>{t('tasks.dueAllDay')}</Text>
            </View>
            <Button
              title={t('tasks.noDue')}
              variant="ghost"
              onPress={() => {
                change({ dueDate: '', dueTime: '', rule: null, reminders: [] });
              }}
            />
          </>
        ) : (
          <Button
            title={t('tasks.due')}
            onPress={() => {
              change({ dueDate: toLocalString(new Date()).slice(0, 10) });
            }}
          />
        )}
        <Select
          label={t('tasks.priority')}
          value={draft.priority}
          closeLabel={t('actions.close')}
          options={TASK_PRIORITIES.map((priority) => ({ value: priority, label: priorityLabel[priority] }))}
          onChange={(priority) => {
            change({ priority: priority as TaskDraft['priority'] });
          }}
        />
        {props.lists.length > 1 ? (
          <Select
            label={t('tasks.listChoice')}
            value={draft.listId}
            closeLabel={t('actions.close')}
            options={props.lists.map((list) => ({ value: list.id, label: list.name }))}
            onChange={(listId) => {
              change({ listId });
            }}
          />
        ) : null}
        <Select
          label={t('tasks.parent')}
          value={draft.parent}
          closeLabel={t('actions.close')}
          options={[
            { value: '', label: t('tasks.noParent') },
            ...props.parents
              .filter((entry) => entry.uid && entry.id !== task?.id)
              .map((entry) => ({ value: entry.uid ?? '', label: entry.title })),
          ]}
          onChange={(parent) => {
            change({ parent });
          }}
        />
        {draft.dueDate !== '' ? (
          <>
            <RepeatField
              start={`${draft.dueDate}T${draft.dueTime || '00:00'}`}
              value={draft.rule}
              onChange={(rule) => {
                change({ rule });
              }}
            />
            <RemindersField
              value={draft.reminders}
              onChange={(reminders) => {
                change({ reminders });
              }}
            />
          </>
        ) : null}
        {problem ? (
          <Text style={styles.problem} accessibilityRole="alert">
            {problem}
          </Text>
        ) : null}
      </ScrollView>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
