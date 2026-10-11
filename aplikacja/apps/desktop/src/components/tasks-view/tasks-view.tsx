import { useMemo, useState } from 'react';
import { Button, Chip, EmptyState, Input, TaskList, useToast } from '@nexus-mail/design-system/web';

import { describeError, newTask, taskRow, uiLabels } from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { useApp } from '../../app-context.js';
import { LoadingView } from '../state-views.js';
import './tasks-view.css';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function TasksView() {
  const { collaboration, translator, signedOut } = useApp();
  const planner = collaboration.planner;
  if (!planner) return <EmptyState title={translator.t('errors.moduleUnavailable')} />;
  return <Tasks planner={planner} signedOut={signedOut} />;
}

function Tasks({
  planner,
  signedOut,
}: {
  planner: NonNullable<ReturnType<typeof useApp>['collaboration']['planner']>;
  signedOut: () => void;
}) {
  const { translator } = useApp();
  const t = translator.t;
  const toast = useToast();
  const state = useObservable(planner);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [showDone, setShowDone] = useState(false);
  const labels = useMemo(() => uiLabels(translator).tasks, [translator]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const tasks = useMemo(() => state.objects.filter((object) => object['@type'] === 'Task'), [state.objects]);
  const items = useMemo(() => {
    const now = new Date();
    return tasks
      .map((task) => taskRow(task, now))
      .filter((row) => showDone || !row.done)
      .map((row) => ({
        id: row.id,
        title: row.title,
        done: row.done,
        overdue: row.overdue,
        ...(row.due ? { dueLabel: translator.formatDate(row.due, 'dateTime') } : {}),
        ...(row.note ? { note: row.note } : {}),
      }));
  }, [tasks, showDone, translator]);

  const add = async () => {
    const calendar = state.calendars.find((entry) => entry.isDefault) ?? state.calendars[0];
    if (!calendar || title.trim() === '') return;
    try {
      await planner.saveEvent(newTask(title, due || null, calendar.id, DEVICE_ZONE));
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
      await planner.toggleTask(task, DEVICE_ZONE);
    } catch (error) {
      fail(error);
    }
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
      </form>
      <div className="tasks-view-filter">
        <Chip selected={showDone} onSelectedChange={setShowDone}>
          {t('tasks.showDone')}
        </Chip>
        {state.pending > 0 ? <span role="status">{t('offline.pending', { count: state.pending })}</span> : null}
      </div>
      <div className="tasks-view-list">
        {!state.loaded ? <LoadingView /> : <TaskList tasks={items} labels={labels} onToggle={(id) => void toggle(id)} />}
      </div>
    </section>
  );
}
