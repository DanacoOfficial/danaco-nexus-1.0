import { useMemo, useState } from 'react';
import { Button, Chip, Input, TaskList, useToast } from '@nexus-mail/design-system/web';

import { describeError, newTask, taskCompletion, taskRow, uiLabels } from '@nexus-mail/client-core';
import { useApp } from '../../app-context.js';
import { useLoad } from '@nexus-mail/client-core/react';
import { FailureView, LoadingView } from '../state-views.js';
import './tasks-view.css';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function TasksView() {
  const { account, translator, signedOut } = useApp();
  const t = translator.t;
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [showDone, setShowDone] = useState(false);
  const loaded = useLoad(async () => {
    const api = await account.calendar();
    const [tasks, calendars] = await Promise.all([api.tasks(), api.calendars()]);
    return { tasks, calendars };
  }, [account]);
  const labels = useMemo(() => uiLabels(translator).tasks, [translator]);

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const items = useMemo(() => {
    if (loaded.status !== 'ready') return [];
    const now = new Date();
    return loaded.data.tasks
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
  }, [loaded, showDone, translator]);

  const add = async () => {
    if (loaded.status !== 'ready' || title.trim() === '') return;
    const calendar = loaded.data.calendars.find((entry) => entry.isDefault) ?? loaded.data.calendars[0];
    if (!calendar) return;
    try {
      await (await account.calendar()).save(newTask(title, due || null, calendar.id, DEVICE_ZONE));
      setTitle('');
      setDue('');
      loaded.reload();
    } catch (error) {
      fail(error);
    }
  };

  const toggle = async (id: string, done: boolean) => {
    try {
      await (await account.calendar()).update(id, taskCompletion(done));
      if (loaded.status === 'ready') loaded.reload();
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
      </div>
      <div className="tasks-view-list">
        {loaded.status === 'loading' ? <LoadingView /> : null}
        {loaded.status === 'failed' ? <FailureView error={loaded.error} onRetry={loaded.reload} /> : null}
        {loaded.status === 'ready' ? (
          <TaskList tasks={items} labels={labels} onToggle={(id, done) => void toggle(id, done)} />
        ) : null}
      </div>
    </section>
  );
}
