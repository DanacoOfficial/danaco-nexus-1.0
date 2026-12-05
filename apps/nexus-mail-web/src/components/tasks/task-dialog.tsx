// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/tasks/task-dialog.tsx
// Responsibility:   Implements task-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { Calendar, CalendarEvent, EventInput } from '@nexus-mail/jmap-client';
import {
  dueDay,
  parentRelation,
  parentUid,
  PRIORITY_VALUE,
  taskPriority,
  type TaskPriority,
  WEEKDAYS,
} from '@nexus-mail/domain';
import { useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { alertsFrom, reminderMinutes } from '../calendar/event-form';
import { RecurrenceEditor } from '../calendar/recurrence-editor';
import { RemindersField } from '../calendar/reminders-field';
import { Dialog } from '../dialog';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';
const PRIORITIES: readonly TaskPriority[] = ['none', 'low', 'medium', 'high'];

export interface TaskDialogProps {
  t: Record<MessageKey, string>;
  locale: string;
  zone: string;
  task: CalendarEvent | null;
  lists: readonly Calendar[];
  defaultListId: string;
  /** Tasks a task can be placed under, other than itself and its own subtasks. */
  parents: readonly CalendarEvent[];
  defaultReminder: number | null;
  initialDue?: string;
  onSave: (input: EventInput, existing: CalendarEvent | null) => Promise<void>;
  onDelete: (task: CalendarEvent) => Promise<void>;
  onClose: () => void;
}

/** Window of a task: title, notes, due time, priority, list, repeat, reminders and the task it belongs to. */
export function TaskDialog(props: TaskDialogProps) {
  const { t, task, zone } = props;
  const day = task ? dueDay(task, zone) : (props.initialDue ?? null);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [dueDate, setDueDate] = useState(day ?? '');
  const [dueTime, setDueTime] = useState(task?.due && !task.showWithoutTime ? task.due.slice(11, 16) : '');
  const [priority, setPriority] = useState<TaskPriority>(task ? taskPriority(task) : 'none');
  const [listId, setListId] = useState(
    task ? (Object.keys(task.calendarIds)[0] ?? props.defaultListId) : props.defaultListId,
  );
  const [parent, setParent] = useState(task ? (parentUid(task) ?? '') : '');
  const [rule, setRule] = useState(task?.recurrenceRule ?? null);
  const [reminders, setReminders] = useState<number[]>(
    task ? reminderMinutes(task.alerts) : props.defaultReminder === null ? [] : [props.defaultReminder],
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const weekdayName = (entry: (typeof WEEKDAYS)[number]) =>
    new Intl.DateTimeFormat(props.locale, { weekday: 'long', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, 9, 4 + WEEKDAYS.indexOf(entry), 12)),
    );

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      props.onClose();
    } catch {
      setProblem(t.saveFailed);
      setBusy(false);
    }
  }

  return (
    <Dialog title={task ? t.taskEdit : t.taskNew} closeLabel={t.close} onClose={props.onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) {
            setProblem(t.taskInvalid);
            return;
          }
          const timed = dueDate !== '' && dueTime !== '';
          const base: EventInput = task ? { ...task } : { calendarIds: {}, title: '' };
          Reflect.deleteProperty(base, 'id');
          const input: EventInput = {
            ...base,
            '@type': 'Task',
            title: title.trim(),
            description,
            calendarIds: { [listId]: true },
            progress: task?.progress ?? 'needs-action',
            priority: PRIORITY_VALUE[priority] ?? 0,
            timeZone: timed ? zone : null,
            showWithoutTime: dueDate !== '' && !timed,
            recurrenceRule: rule,
            relatedTo: parent ? parentRelation(parent) : null,
            alerts: dueDate ? alertsFrom(reminders) : null,
          };
          if (dueDate) input.due = `${dueDate}T${timed ? dueTime : '00:00'}:00`;
          else Reflect.deleteProperty(input, 'due');
          void run(() => props.onSave(input, task));
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.taskTitle}</span>
          <input
            data-autofocus
            className={field}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.eventDescription}</span>
          <textarea
            className={`${field} min-h-20`}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
          />
        </label>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t.taskDue}</span>
            <input
              type="date"
              className={field}
              value={dueDate}
              onChange={(event) => {
                setDueDate(event.target.value);
              }}
            />
          </label>
          <input
            type="time"
            aria-label={t.taskDueTime}
            className={field}
            value={dueTime}
            disabled={dueDate === ''}
            onChange={(event) => {
              setDueTime(event.target.value);
            }}
          />
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t.taskPriority}</span>
            <select
              className={field}
              value={priority}
              onChange={(event) => {
                setPriority(event.target.value as TaskPriority);
              }}
            >
              {PRIORITIES.map((entry) => (
                <option key={entry} value={entry}>
                  {t[`taskPriority_${entry}` as MessageKey]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t.taskList}</span>
            <select
              className={field}
              value={listId}
              onChange={(event) => {
                setListId(event.target.value);
              }}
            >
              {props.lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-muted">{t.taskParent}</span>
            <select
              className={field}
              value={parent}
              onChange={(event) => {
                setParent(event.target.value);
              }}
            >
              <option value="">{t.taskNoParent}</option>
              {props.parents
                .filter((entry) => entry.uid && entry.id !== task?.id)
                .map((entry) => (
                  <option key={entry.id} value={entry.uid}>
                    {entry.title}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {dueDate ? (
          <>
            <RecurrenceEditor
              t={t}
              start={`${dueDate}T${dueTime || '00:00'}:00`}
              value={rule}
              weekdayName={weekdayName}
              onChange={setRule}
            />
            <RemindersField t={t} value={reminders} onChange={setReminders} />
          </>
        ) : null}
        {problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null}
        <div className="flex justify-between gap-2">
          {task ? (
            <button
              type="button"
              disabled={busy}
              className="rounded-lg px-4 py-2 text-danger hover:bg-hover"
              onClick={() => {
                void run(() => props.onDelete(task));
              }}
            >
              {t.delete}
            </button>
          ) : (
            <span />
          )}
          <span className="flex gap-2">
            <button type="button" className="rounded-lg px-4 py-2 hover:bg-hover" onClick={props.onClose}>
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
            >
              {t.save}
            </button>
          </span>
        </div>
      </form>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
