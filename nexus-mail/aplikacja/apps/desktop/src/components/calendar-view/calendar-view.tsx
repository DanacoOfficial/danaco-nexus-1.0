import { useMemo, useState } from 'react';
import {
  Button,
  CalendarGrid,
  type CalendarEvent as GridEvent,
  Dialog,
  EmptyState,
  Input,
  Select,
  Tabs,
  Textarea,
  useToast,
} from '@nexus-mail/design-system/web';
import {
  describeError,
  type EventForm,
  eventFromForm,
  EventFormError,
  eventInterval,
  eventsOnDay,
  formFromEvent,
  monthRange,
  ownParticipation,
  type Repeat,
  toLocalString,
  weekRange,
} from '@nexus-mail/client-core';
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { useLoad } from '@nexus-mail/client-core/react';
import { FailureView, LoadingView } from '../state-views.js';
import './calendar-view.css';

type Mode = 'month' | 'week';

const utc = (date: Date) => date.toISOString().replace(/\.\d{3}Z$/, 'Z');
const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

function blankForm(day: Date): EventForm {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9);
  const end = new Date(start.getTime() + 3_600_000);
  return {
    title: '',
    start: toLocalString(start).slice(0, 16),
    end: toLocalString(end).slice(0, 16),
    allDay: false,
    location: '',
    description: '',
    guests: [],
    repeat: 'none',
  };
}

export function CalendarView() {
  const { account, translator, ownAddress, signedOut } = useApp();
  const t = translator.t;
  const toast = useToast();
  const today = useMemo(() => new Date(), []);
  const [mode, setMode] = useState<Mode>('month');
  const [date, setDate] = useState(today);
  const [selected, setSelected] = useState(today);
  const [editing, setEditing] = useState<{
    id: string | null;
    form: EventForm;
    event: CalendarEvent | null;
  } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const weekStartsOn = 1;

  const range = mode === 'month' ? monthRange(date, weekStartsOn) : weekRange(date, weekStartsOn);
  const rangeKey = `${utc(range.from)}/${utc(range.to)}`;
  const loaded = useLoad(async () => {
    const api = await account.calendar();
    const [events, calendars] = await Promise.all([
      api.events(utc(range.from), utc(range.to)),
      api.calendars(),
    ]);
    return { events: events.filter((event) => event['@type'] !== 'Task'), calendars };
  }, [account, rangeKey]);

  const shown = useMemo(() => {
    if (loaded.status !== 'ready') return [];
    return loaded.data.events.flatMap((event) => {
      const interval = eventInterval(event);
      return interval ? [{ event, interval }] : [];
    });
  }, [loaded]);

  const gridEvents: GridEvent[] = shown.map(({ event, interval }) => ({
    id: event.id,
    title: event.title || t('calendar.untitled'),
    start: interval.start,
    end: interval.end,
    allDay: interval.allDay,
  }));
  const dayEvents = eventsOnDay(shown, selected);

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const save = async () => {
    if (!editing || loaded.status !== 'ready') return;
    const calendar = loaded.data.calendars.find((entry) => entry.isDefault) ?? loaded.data.calendars[0];
    if (!calendar) return;
    try {
      const input = eventFromForm(editing.form, calendar.id, DEVICE_ZONE);
      const api = await account.calendar();
      await api.save(input, editing.id ?? undefined, editing.form.guests.length > 0);
      setEditing(null);
      setProblem(null);
      loaded.reload();
    } catch (error) {
      if (error instanceof EventFormError) setProblem(t('calendar.invalidRange'));
      else fail(error);
    }
  };

  const remove = async () => {
    if (!editing?.id) return;
    try {
      await (await account.calendar()).remove(editing.id);
      setEditing(null);
      loaded.reload();
    } catch (error) {
      fail(error);
    }
  };

  const respond = async (status: 'accepted' | 'declined' | 'tentative') => {
    const own = editing?.event ? ownParticipation(editing.event, ownAddress) : null;
    if (!editing?.id || !own) return;
    try {
      await (await account.calendar()).respond(editing.id, own.id, status);
      setEditing(null);
      loaded.reload();
    } catch (error) {
      fail(error);
    }
  };

  const move = (direction: -1 | 1) => {
    setDate(
      mode === 'month'
        ? new Date(date.getFullYear(), date.getMonth() + direction, 1)
        : new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7 * direction),
    );
  };

  const open = (id: string) => {
    const found = shown.find(({ event }) => event.id === id)?.event;
    const form = found ? formFromEvent(found) : null;
    if (found && form) setEditing({ id: found.id, form, event: found });
  };

  const change = (patch: Partial<EventForm>) => {
    setEditing((current) => (current ? { ...current, form: { ...current.form, ...patch } } : current));
  };

  const own = editing?.event ? ownParticipation(editing.event, ownAddress) : null;
  const repeats: { value: Repeat; label: string }[] = [
    { value: 'none', label: t('calendar.repeatNone') },
    { value: 'daily', label: t('calendar.repeatDaily') },
    { value: 'weekly', label: t('calendar.repeatWeekly') },
    { value: 'monthly', label: t('calendar.repeatMonthly') },
    { value: 'yearly', label: t('calendar.repeatYearly') },
  ];

  return (
    <section className="calendar-view" aria-label={t('calendar.title')}>
      <header className="calendar-view-bar">
        <h2 className="calendar-view-heading">{translator.formatDate(date, 'monthYear')}</h2>
        <Button
          onClick={() => {
            move(-1);
          }}
        >
          {t('calendar.previous')}
        </Button>
        <Button
          onClick={() => {
            setDate(today);
            setSelected(today);
          }}
        >
          {t('calendar.today')}
        </Button>
        <Button
          onClick={() => {
            move(1);
          }}
        >
          {t('calendar.next')}
        </Button>
        <Tabs
          label={t('calendar.title')}
          value={mode}
          onChange={(id) => {
            setMode(id as Mode);
          }}
          tabs={[
            { id: 'month', label: t('calendar.month'), panel: null },
            { id: 'week', label: t('calendar.week'), panel: null },
          ]}
        />
        <Button
          variant="primary"
          onClick={() => {
            setEditing({ id: null, form: blankForm(selected), event: null });
          }}
        >
          {t('calendar.newEvent')}
        </Button>
      </header>
      {loaded.status === 'loading' ? <LoadingView /> : null}
      {loaded.status === 'failed' ? <FailureView error={loaded.error} onRetry={loaded.reload} /> : null}
      {loaded.status === 'ready' ? (
        <div className="calendar-view-body">
          <CalendarGrid
            date={date}
            selected={selected}
            today={today}
            mode={mode}
            events={gridEvents}
            locale={translator.locale}
            weekStartsOn={weekStartsOn}
            labels={{
              grid: translator.formatDate(date, 'monthYear'),
              more: (count) => t('calendar.more', { count }),
              allDay: t('calendar.allDay'),
            }}
            onSelectDate={setSelected}
            onOpenEvent={open}
          />
          <aside className="calendar-view-day" aria-label={translator.formatDate(selected, 'dateLong')}>
            <h3 className="calendar-view-day-title">{translator.formatDate(selected, 'dateLong')}</h3>
            {dayEvents.length === 0 ? (
              <EmptyState title={t('calendar.noEvents')} />
            ) : (
              <ul className="calendar-view-day-list">
                {dayEvents.map(({ event, interval }) => (
                  <li key={`${event.id}-${event.recurrenceId ?? ''}`}>
                    <button
                      type="button"
                      className="calendar-view-day-event"
                      onClick={() => {
                        open(event.id);
                      }}
                    >
                      <span className="calendar-view-day-time">
                        {interval.allDay
                          ? t('calendar.allDay')
                          : translator.formatDate(interval.start, 'time')}
                      </span>
                      <span>{event.title || t('calendar.untitled')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      ) : null}
      <Dialog
        open={editing !== null}
        onClose={() => {
          setEditing(null);
          setProblem(null);
        }}
        title={editing?.id ? editing.form.title || t('calendar.untitled') : t('calendar.newEvent')}
        closeLabel={t('actions.close')}
        footer={
          <>
            {editing?.id ? (
              <Button variant="danger" onClick={() => void remove()}>
                {t('calendar.deleteEvent')}
              </Button>
            ) : null}
            <Button
              onClick={() => {
                setEditing(null);
                setProblem(null);
              }}
            >
              {t('actions.cancel')}
            </Button>
            <Button variant="primary" onClick={() => void save()}>
              {t('actions.save')}
            </Button>
          </>
        }
      >
        {editing ? (
          <div className="calendar-view-form">
            {own ? (
              <div className="calendar-view-invitation" role="group" aria-label={t('calendar.invitation')}>
                <Button size="sm" variant="primary" onClick={() => void respond('accepted')}>
                  {t('calendar.accept')}
                </Button>
                <Button size="sm" onClick={() => void respond('tentative')}>
                  {t('calendar.tentative')}
                </Button>
                <Button size="sm" onClick={() => void respond('declined')}>
                  {t('calendar.decline')}
                </Button>
              </div>
            ) : null}
            <Input
              label={t('calendar.eventTitle')}
              value={editing.form.title}
              onChange={(event) => {
                change({ title: event.target.value });
              }}
            />
            <label className="calendar-view-check">
              <input
                type="checkbox"
                checked={editing.form.allDay}
                onChange={(event) => {
                  change({ allDay: event.target.checked });
                }}
              />
              {t('calendar.allDay')}
            </label>
            <Input
              label={t('calendar.start')}
              type={editing.form.allDay ? 'date' : 'datetime-local'}
              value={editing.form.allDay ? editing.form.start.slice(0, 10) : editing.form.start}
              onChange={(event) => {
                change({ start: event.target.value });
              }}
            />
            <Input
              label={t('calendar.end')}
              type={editing.form.allDay ? 'date' : 'datetime-local'}
              value={editing.form.allDay ? editing.form.end.slice(0, 10) : editing.form.end}
              onChange={(event) => {
                change({ end: event.target.value });
              }}
            />
            <Input
              label={t('calendar.location')}
              value={editing.form.location}
              onChange={(event) => {
                change({ location: event.target.value });
              }}
            />
            <Input
              label={t('calendar.guests')}
              value={editing.form.guests.join(', ')}
              onChange={(event) => {
                change({ guests: event.target.value.split(/[,;]/).map((address) => address.trim()) });
              }}
            />
            <Select
              label={t('calendar.repeat')}
              options={repeats}
              value={editing.form.repeat}
              onChange={(event) => {
                change({ repeat: event.target.value as Repeat });
              }}
            />
            <Textarea
              label={t('calendar.description')}
              value={editing.form.description}
              onChange={(event) => {
                change({ description: event.target.value });
              }}
            />
            {problem ? (
              <p className="calendar-view-problem" role="alert">
                {problem}
              </p>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </section>
  );
}
