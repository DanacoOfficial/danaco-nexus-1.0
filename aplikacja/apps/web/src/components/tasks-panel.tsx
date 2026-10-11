'use client';

import type { CalendarApi, CalendarEvent } from '@nexus-mail/jmap-client';
import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { panelFrame } from './panel-frame';

export interface TasksPanelProps {
  t: Record<MessageKey, string>;
  api: Pick<CalendarApi, 'calendars' | 'tasks' | 'save' | 'update' | 'remove'>;
  timeZone: string;
  onClose: () => void;
  /** Changes when the data changed on another device; the panel then loads again. */
  revision?: number;
  /** A page of the app instead of a floating window. */
  embedded?: boolean;
}

/** Tasks kept in the calendars (JSCalendar `Task`): open ones first, completion and removal. */
export function TasksPanel({ t, api, revision = 0, timeZone, onClose, embedded }: TasksPanelProps) {
  const [tasks, setTasks] = useState<CalendarEvent[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');

  const load = useCallback(() => {
    api.tasks().then(setTasks, () => {
      setProblem(t.error);
    });
  }, [api, t.error, revision]);

  useEffect(load, [load]);

  function run(action: Promise<unknown>) {
    action.then(
      () => {
        setProblem(null);
        load();
      },
      () => {
        setProblem(t.saveFailed);
      },
    );
  }

  async function add() {
    const calendars = await api.calendars();
    const calendar = calendars.find((entry) => entry.isDefault) ?? calendars[0];
    if (!calendar) throw new Error('no calendar');
    await api.save({
      '@type': 'Task',
      calendarIds: { [calendar.id]: true },
      title: title.trim(),
      ...(due ? { due: `${due}:00`, timeZone } : {}),
      progress: 'needs-action',
    });
    setTitle('');
    setDue('');
  }

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
  return (
    <section
      aria-labelledby="nm-tasks-title"
      {...panelFrame(
        embedded,
        'nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(520px,calc(100vw-2rem))] flex-col gap-3 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl',
      )}
    >
      <h2 id="nm-tasks-title" className="text-lg font-semibold">
        {t.tasks}
      </h2>
      {tasks === null && !problem ? <p className="text-muted">{t.loading}</p> : null}
      {tasks?.length === 0 ? <p className="text-muted">{t.noTasks}</p> : null}
      <ul className="flex flex-col gap-2">
        {(tasks ?? []).map((task) => {
          const done = task.progress === 'completed';
          return (
            <li
              key={task.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2"
            >
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() => {
                    run(api.update(task.id, { progress: done ? 'needs-action' : 'completed' }));
                  }}
                />
                <span className={done ? 'text-muted line-through' : 'font-semibold'}>{task.title}</span>
                {task.due ? (
                  <time className="text-muted" dateTime={task.due}>
                    {task.due.slice(0, 16).replace('T', ' ')}
                  </time>
                ) : null}
              </label>
              <button
                type="button"
                aria-label={`${t.delete} ${task.title}`}
                onClick={() => {
                  run(api.remove(task.id));
                }}
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (title.trim()) run(add());
          else setProblem(t.taskInvalid);
        }}
      >
        <label className="flex flex-col">
          <span className="text-muted">{t.taskTitle}</span>
          <input
            className={input}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col">
          <span className="text-muted">{t.taskDue}</span>
          <input
            type="datetime-local"
            className={input}
            value={due}
            onChange={(event) => {
              setDue(event.target.value);
            }}
          />
        </label>
        <button type="submit" className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
          {t.addTask}
        </button>
      </form>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <button type="button" className="self-end rounded-lg px-3 py-2 hover:bg-hover" onClick={onClose}>
        {t.close}
      </button>
    </section>
  );
}
