// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/calendar-view/calendar-view.tsx
// Responsibility:   Implements calendar-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useMemo, useRef, useState } from 'react';
import {
  Button,
  CalendarGrid,
  type CalendarEvent as GridEvent,
  EmptyState,
  Tabs,
  useToast,
} from '@nexus-mail/design-system/web';
import {
  calendarZone,
  eventCalendars,
  type CalendarController,
  describeError,
  type EditedEvent,
  type EventDraftDefaults,
  saveCalendarEvent,
  type SeriesScope,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { addDaysLocal, expandEvents, type Occurrence } from '@nexus-mail/domain';
import { canWrite, type CalendarEvent, type EventInput } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { tauriShell } from '../../shell.js';
import { CalendarsDialog } from '../calendars-dialog/calendars-dialog.js';
import { EventDialog } from '../event-dialog/event-dialog.js';
import { LoadingView } from '../state-views.js';
import './calendar-view.css';

type Mode = 'day' | 'week' | 'month' | 'agenda';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const AGENDA_DAYS = 14;
const localDay = (date: Date) => date.toLocaleDateString('sv-SE');

export function CalendarView() {
  const { collaboration, translator } = useApp();
  if (!collaboration.planner) return <EmptyState title={translator.t('errors.moduleUnavailable')} />;
  return <Calendar planner={collaboration.planner} />;
}

interface Editing extends EditedEvent {
  occurrence: Occurrence | null;
  defaults: EventDraftDefaults;
  readOnly: boolean;
}

/** Start and end of what a view shows, as instants; `date` is any day inside it. */
function rangeOf(mode: Mode, date: Date, weekStartsOn: number): { from: Date; to: Date } {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (mode === 'day')
    return { from: day, to: new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1) };
  if (mode === 'agenda')
    return { from: day, to: new Date(day.getFullYear(), day.getMonth(), day.getDate() + AGENDA_DAYS) };
  if (mode === 'week') {
    const back = (day.getDay() - weekStartsOn + 7) % 7;
    const from = new Date(day.getFullYear(), day.getMonth(), day.getDate() - back);
    return { from, to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7) };
  }
  const first = new Date(day.getFullYear(), day.getMonth(), 1);
  const back = (first.getDay() - weekStartsOn + 7) % 7;
  const from = new Date(first.getFullYear(), first.getMonth(), 1 - back);
  const last = new Date(day.getFullYear(), day.getMonth() + 1, 0);
  const forward = (weekStartsOn + 6 - last.getDay() + 7) % 7;
  return { from, to: new Date(last.getFullYear(), last.getMonth(), last.getDate() + forward + 1) };
}

function Calendar({ planner }: { planner: CalendarController }) {
  const { translator, signedOut, collaboration, userSettings } = useApp();
  const t = translator.t;
  const toast = useToast();
  // The zone, the first day of the week and the first reminder are the person's choices kept in the account (as in the webmail).
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const weekStartsOn = userSettings.weekStartsOn;
  const today = useMemo(() => new Date(), []);
  const [mode, setMode] = useState<Mode>('month');
  const [date, setDate] = useState(today);
  const [selected, setSelected] = useState(today);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [managing, setManaging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const state = useObservable(planner);
  // Calendars that are lists of tasks (marked in the account, as in the webmail) are not shown in the calendar.
  const calendars = useMemo(
    () => eventCalendars(state.calendars, userSettings.taskLists),
    [state.calendars, userSettings.taskLists],
  );

  const range = useMemo(() => rangeOf(mode, date, weekStartsOn), [mode, date, weekStartsOn]);
  const hidden = useMemo(
    () =>
      new Set(
        calendars.filter((calendar) => calendar.isVisible === false).map((calendar) => calendar.id),
      ),
    [calendars],
  );
  const visibleObjects = useMemo(
    () =>
      state.objects.filter(
        (object) =>
          object['@type'] !== 'Task' &&
          (Object.keys(object.calendarIds).length === 0 ||
            Object.keys(object.calendarIds).some((id) => !hidden.has(id))),
      ),
    [state.objects, hidden],
  );
  const feedEvents = useMemo(
    () => state.feeds.filter((feed) => !state.hiddenFeeds.includes(feed.id)).flatMap((feed) => feed.events),
    [state.feeds, state.hiddenFeeds],
  );

  // Series are expanded here, on the copy held on this computer, so the views work without a connection.
  const shown = useMemo(
    () => expandEvents([...visibleObjects, ...feedEvents], range.from, range.to, zone),
    [visibleObjects, feedEvents, range, zone],
  );
  const gridEvents: GridEvent[] = shown.map((occurrence) => ({
    id: occurrence.key,
    title: occurrence.event.title || t('calendar.untitled'),
    start: occurrence.start,
    end: occurrence.end,
    allDay: occurrence.allDay,
  }));
  const onDay = (day: string) =>
    shown.filter(
      (occurrence) => occurrence.localStart.slice(0, 10) <= day && occurrence.localEnd.slice(0, 10) >= day,
    );

  const fail = (error: unknown) => {
    const human = describeError(error);
    if (human.signIn) signedOut();
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const writable = calendars.filter(canWrite);
  const defaultCalendar = writable.find((entry) => entry.isDefault) ?? writable[0];

  const defaultsAt = (day: string): EventDraftDefaults => ({
    calendarId: defaultCalendar?.id ?? '',
    timeZone: zone,
    start: `${day}T09:00:00`,
    minutes: 60,
    reminder: userSettings.defaultReminderMinutes,
  });

  const openNew = () => {
    if (!defaultCalendar) return;
    setEditing({ event: null, occurrence: null, defaults: defaultsAt(localDay(selected)), readOnly: false });
  };

  const open = (key: string) => {
    const occurrence = shown.find((entry) => entry.key === key);
    if (!occurrence) return;
    // Calendars from the web are shown but cannot be changed.
    const master = state.objects.find((object) => object.id === occurrence.eventId);
    if (!master) {
      setEditing({
        event: occurrence.event,
        occurrence,
        defaults: defaultsAt(occurrence.localStart.slice(0, 10)),
        readOnly: true,
      });
      return;
    }
    const calendar = state.calendars.find((entry) => master.calendarIds[entry.id]);
    setEditing({
      event: master,
      occurrence,
      defaults: defaultsAt(occurrence.localStart.slice(0, 10)),
      readOnly: calendar ? !canWrite(calendar) : false,
    });
  };

  const move = (direction: -1 | 1) => {
    const iso = `${localDay(date)}T00:00:00`;
    const days = mode === 'day' ? 1 : mode === 'week' ? 7 : mode === 'agenda' ? AGENDA_DAYS : 0;
    setDate(
      days === 0
        ? new Date(date.getFullYear(), date.getMonth() + direction, 1)
        : new Date(`${addDaysLocal(iso, days * direction).slice(0, 10)}T12:00:00`),
    );
  };

  const importFile = async (file: File | undefined) => {
    const calendar = defaultCalendar;
    if (!file || !calendar) return;
    try {
      const count = await planner.importIcs(await file.text(), calendar.id, zone);
      toast.show({ title: t('calendar.imported', { count }), tone: 'success' });
    } catch (error) {
      fail(error);
    }
  };

  const exportFile = async () => {
    try {
      const text = planner.exportIcs([], t('modules.calendar'));
      const saved = await tauriShell.saveFile('kalendarz.ics', new TextEncoder().encode(text), false);
      if (saved) toast.show({ title: t('calendar.exported'), tone: 'success' });
    } catch (error) {
      fail(error);
    }
  };

  const days = Array.from({ length: mode === 'agenda' ? AGENDA_DAYS : 1 }, (_, index) =>
    addDaysLocal(
      `${localDay(mode === 'day' ? date : mode === 'agenda' ? date : selected)}T00:00:00`,
      index,
    ).slice(0, 10),
  );
  const modes: { id: Mode; label: string }[] = [
    { id: 'day', label: t('calendar.day') },
    { id: 'week', label: t('calendar.week') },
    { id: 'month', label: t('calendar.month') },
    { id: 'agenda', label: t('calendar.agenda') },
  ];
  const listItem = (occurrence: Occurrence) => (
    <li key={occurrence.key}>
      <button
        type="button"
        className="calendar-view-day-event"
        onClick={() => {
          open(occurrence.key);
        }}
      >
        <span className="calendar-view-day-time">
          {occurrence.allDay ? t('calendar.allDay') : translator.formatDate(occurrence.start, 'time')}
        </span>
        <span>{occurrence.event.title || t('calendar.untitled')}</span>
      </button>
    </li>
  );

  return (
    <section className="calendar-view" aria-label={t('calendar.title')}>
      <header className="calendar-view-bar">
        <h2 className="calendar-view-heading">
          {translator.formatDate(date, mode === 'month' ? 'monthYear' : 'dateLong')}
        </h2>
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
          tabs={modes.map((entry) => ({ ...entry, panel: null }))}
        />
        <Button variant="primary" disabled={!defaultCalendar} onClick={openNew}>
          {t('calendar.newEvent')}
        </Button>
        <Button
          onClick={() => {
            setManaging(true);
          }}
        >
          {t('calendar.calendars')}
        </Button>
        <Button
          disabled={!defaultCalendar}
          onClick={() => {
            picker.current?.click();
          }}
        >
          {t('calendar.import')}
        </Button>
        <Button onClick={() => void exportFile()}>{t('calendar.export')}</Button>
        <input
          ref={picker}
          type="file"
          accept=".ics,text/calendar"
          hidden
          onChange={(event) => {
            void importFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </header>
      {state.feeds.length > 0 ? (
        <p className="calendar-view-feeds">
          {state.feeds.map((feed, index) => (
            <label key={feed.id}>
              <input
                type="checkbox"
                checked={!state.hiddenFeeds.includes(feed.id)}
                onChange={(event) => {
                  planner.setFeedHidden(feed.id, !event.target.checked);
                }}
              />{' '}
              {t('calendar.feed', { number: index + 1 })}{' '}
            </label>
          ))}
        </p>
      ) : null}
      {!state.loaded ? <LoadingView /> : null}
      {state.pending > 0 ? <p role="status">{t('offline.pending', { count: state.pending })}</p> : null}
      {state.rejected > 0 ? (
        <p role="alert">
          {t('offline.rejected', { count: state.rejected })}{' '}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              planner.clearRejected();
            }}
          >
            {t('notifications.dismiss')}
          </Button>
        </p>
      ) : null}
      {state.loaded ? (
        <div className="calendar-view-body">
          {mode === 'month' || mode === 'week' ? (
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
          ) : null}
          {mode === 'month' || mode === 'week' ? (
            <aside className="calendar-view-day" aria-label={translator.formatDate(selected, 'dateLong')}>
              <h3 className="calendar-view-day-title">{translator.formatDate(selected, 'dateLong')}</h3>
              {onDay(localDay(selected)).length === 0 ? (
                <EmptyState title={t('calendar.noEvents')} />
              ) : (
                <ul className="calendar-view-day-list">{onDay(localDay(selected)).map(listItem)}</ul>
              )}
            </aside>
          ) : (
            <div className="calendar-view-day">
              {days.map((day) =>
                onDay(day).length === 0 && mode === 'agenda' ? null : (
                  <div key={day}>
                    <h3 className="calendar-view-day-title">
                      {translator.formatDate(`${day}T12:00:00`, 'dateLong')}
                    </h3>
                    {onDay(day).length === 0 ? (
                      <EmptyState title={t('calendar.noEvents')} />
                    ) : (
                      <ul className="calendar-view-day-list">{onDay(day).map(listItem)}</ul>
                    )}
                  </div>
                ),
              )}
              {mode === 'agenda' && shown.length === 0 ? <EmptyState title={t('calendar.noEvents')} /> : null}
            </div>
          )}
        </div>
      ) : null}
      {editing ? (
        <EventDialog
          calendars={writable}
          event={editing.event}
          occurrence={editing.occurrence}
          defaults={editing.defaults}
          objects={state.objects}
          zone={zone}
          readOnly={editing.readOnly}
          people={collaboration.people}
          principals={collaboration.principals}
          onSave={(input: EventInput, scope: SeriesScope | null, current: EditedEvent) =>
            saveCalendarEvent(planner, input, scope, current, zone)
          }
          onDelete={async (scope) => {
            const event: CalendarEvent | null = editing.event;
            if (!event) return;
            if (scope && editing.occurrence)
              await planner.removeOccurrence(event, editing.occurrence, scope, zone);
            else await planner.removeObject(event.id);
          }}
          onRespond={async (key, status, comment) => {
            if (editing.event) await planner.respond(editing.event, key, status, comment);
          }}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
      {managing ? (
        <CalendarsDialog
          planner={planner}
          calendars={calendars}
          principals={collaboration.principals}
          onProblem={fail}
          onClose={() => {
            setManaging(false);
          }}
        />
      ) : null}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
