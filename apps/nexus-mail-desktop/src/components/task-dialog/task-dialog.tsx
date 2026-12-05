// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/task-dialog/task-dialog.tsx
// Responsibility:   Implements task-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button, Dialog, Input, Select, Textarea } from '@nexus-mail/design-system/web';
import {
  checkTaskDraft,
  emptyTaskDraft,
  TASK_PRIORITIES,
  type TaskDraft,
  taskDraftFromTask,
  taskFromDraft,
} from '@nexus-mail/client-core';
import type { Calendar, CalendarEvent, EventInput } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { RemindersField } from '../reminders-field/reminders-field.js';
import { RepeatField } from '../repeat-field/repeat-field.js';

export interface TaskDialogProps {
  /** The task to edit; null for a new one. */
  task: CalendarEvent | null;
  lists: readonly Calendar[];
  defaultListId: string;
  /** Tasks this one may be placed under (its own subtasks and itself are left out by the caller). */
  parents: readonly CalendarEvent[];
  zone: string;
  /** Day suggested as the due date of a new task. */
  initialDue?: string;
  onSave: (input: EventInput, existing: CalendarEvent | null) => Promise<void>;
  onDelete: (task: CalendarEvent) => Promise<void>;
  onClose: () => void;
}

/** The window of a task: title, notes, due day and time, priority, list, parent task, repeating and reminders. */
export function TaskDialog(props: TaskDialogProps) {
  const { task, zone } = props;
  const { translator } = useApp();
  const t = translator.t;
  const [draft, setDraft] = useState<TaskDraft>(() =>
    task
      ? taskDraftFromTask(task, zone, props.defaultListId)
      : emptyTaskDraft(props.defaultListId, props.initialDue ?? ''),
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const change = (patch: Partial<TaskDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setProblem(null);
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

  const save = () => {
    if (checkTaskDraft(draft) !== null) {
      setProblem(t('tasks.titleRequired'));
      return;
    }
    void run(() => props.onSave(taskFromDraft(draft, task, zone), task));
  };

  const priorityLabel: Record<(typeof TASK_PRIORITIES)[number], string> = {
    none: t('tasks.priorityNone'),
    low: t('tasks.priorityLow'),
    medium: t('tasks.priorityMedium'),
    high: t('tasks.priorityHigh'),
  };

  return (
    <Dialog
      open
      onClose={props.onClose}
      title={task ? t('tasks.edit') : t('tasks.new')}
      closeLabel={t('actions.close')}
      footer={
        <>
          {task ? (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                void run(() => props.onDelete(task));
              }}
            >
              {t('tasks.delete')}
            </Button>
          ) : null}
          <Button onClick={props.onClose}>{t('actions.cancel')}</Button>
          <Button variant="primary" loading={busy} onClick={save}>
            {t('actions.save')}
          </Button>
        </>
      }
    >
      <Input
        label={t('tasks.taskTitle')}
        value={draft.title}
        autoFocus
        onChange={(event) => {
          change({ title: event.target.value });
        }}
      />
      <Textarea
        label={t('tasks.description')}
        value={draft.description}
        onChange={(event) => {
          change({ description: event.target.value });
        }}
      />
      <Input
        label={t('tasks.dueDate')}
        type="date"
        value={draft.dueDate}
        onChange={(event) => {
          change({ dueDate: event.target.value, ...(event.target.value === '' ? { dueTime: '' } : {}) });
        }}
      />
      <Input
        label={t('tasks.dueTime')}
        type="time"
        value={draft.dueTime}
        disabled={draft.dueDate === ''}
        onChange={(event) => {
          change({ dueTime: event.target.value });
        }}
      />
      <Select
        label={t('tasks.priority')}
        value={draft.priority}
        options={TASK_PRIORITIES.map((priority) => ({ value: priority, label: priorityLabel[priority] }))}
        onChange={(event) => {
          change({ priority: event.target.value as TaskDraft['priority'] });
        }}
      />
      {props.lists.length > 1 ? (
        <Select
          label={t('tasks.listChoice')}
          value={draft.listId}
          options={props.lists.map((list) => ({ value: list.id, label: list.name }))}
          onChange={(event) => {
            change({ listId: event.target.value });
          }}
        />
      ) : null}
      <Select
        label={t('tasks.parent')}
        value={draft.parent}
        options={[
          { value: '', label: t('tasks.noParent') },
          ...props.parents
            .filter((entry) => entry.uid && entry.id !== task?.id)
            .map((entry) => ({ value: entry.uid ?? '', label: entry.title })),
        ]}
        onChange={(event) => {
          change({ parent: event.target.value });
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
      {problem ? <p role="alert">{problem}</p> : null}
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
