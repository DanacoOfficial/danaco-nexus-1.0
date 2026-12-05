// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/calendar-page.tsx
// Responsibility:   Implements calendar-page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  CALENDAR_ACCESS,
  type Calendar,
  type CalendarAccess,
  type CalendarEvent,
  type CalendarFeed,
  canWrite,
  type EventInput,
  type PrincipalsApi,
} from '@nexus-mail/jmap-client';
import {
  addMinutesLocal,
  busyFromOccurrences,
  busyFromServer,
  CALENDAR_VIEWS,
  type CalendarView,
  changesBetween,
  type DisplayItem,
  diffMinutes,
  expandEvents,
  formatDuration,
  instantToLocal,
  moveStartPatch,
  type Occurrence,
  type Period,
  resizeDurationMinutes,
  stepAnchor,
  toDisplayItems,
  viewRange,
} from '@nexus-mail/domain';
import { useMemo, useState, useSyncExternalStore } from 'react';
import type { CalendarController, SeriesScope } from '@nexus-mail/client-core';
import type { ContactsController } from '@nexus-mail/client-core';
import type { Route } from '../../client/route';
import type { MessageKey } from '../../i18n/messages';
import { ModuleError, ModuleSkeleton, OfflineNotice } from '../module-states';
import { AgendaList } from './agenda-list';
import { CalendarManager } from './calendar-manager';
import { CalendarRail } from './calendar-rail';
import { EventDialog } from './event-dialog';
import type { FormDefaults } from './event-form';
import { calendarColor, rangeTitle } from './format';
import { MonthGrid } from './month-grid';
import { TimeGrid } from './time-grid';
import { useNow } from './use-now';

export interface CalendarPageProps {
  t: Record<MessageKey, string>;
  locale: string;
  controller: CalendarController;
  people: ContactsController | null;
  principals: PrincipalsApi | null;
  route: Route;
  navigate: (route: Route, replace?: boolean) => void;
  settings: {
    calendarFeeds: CalendarFeed[];
    taskLists: string[];
    weekStartsOn: 0 | 1;
    timeZone: string;
    defaultReminderMinutes: number | null;
  };
  updateFeeds: (feeds: CalendarFeed[]) => Promise<void>;
  me: { address: string; name?: string };
  addresses: readonly string[];
  zone: string;
  onToast: (text: string) => void;
  onOpenBooking: () => void;
}

type Editing = {
  event: CalendarEvent | null;
  occurrence: Occurrence | null;
  defaults: FormDefaults;
  readOnly: boolean;
};

const FEED_COLORS = ['purple', 'teal', 'orange', 'green', 'red', 'blue'];

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** The calendar module: views, the lists of calendars, creating, moving and answering events. */
export function CalendarPage(props: CalendarPageProps) {
  const { t, locale, controller, route, zone } = props;
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
  const now = useNow();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [managing, setManaging] = useState<Calendar | 'new' | null>(null);

  const today = instantToLocal(now, zone).slice(0, 10);
  const anchor = route.date ?? today;
  const view = route.view;
  const range = useMemo(
    () => viewRange(view, anchor, props.settings.weekStartsOn, zone),
    [view, anchor, props.settings.weekStartsOn, zone],
  );
  const taskLists = new Set(props.settings.taskLists);
  const calendars = state.calendars.filter((calendar) => !taskLists.has(calendar.id));
  const visible = new Set(
    calendars.filter((calendar) => calendar.isVisible !== false).map((calendar) => calendar.id),
  );
  const byId = new Map(state.calendars.map((calendar) => [calendar.id, calendar]));
  const objects = useMemo(
    () => state.objects.filter((object) => object['@type'] !== 'Task'),
    [state.objects],
  );

  const occurrences = useMemo(() => {
    const own = objects.filter((object) => Object.keys(object.calendarIds).some((id) => visible.has(id)));
    const web = state.feeds
      .filter((feed) => !state.hiddenFeeds.includes(feed.id))
      .flatMap((feed) => feed.events);
    return expandEvents([...own, ...web], range.from, range.to, zone);
    // `visible` derives from the calendars in the state, which are in the dependencies.
  }, [objects, state.calendars, state.feeds, state.hiddenFeeds, range, zone]);
  const items = useMemo(() => toDisplayItems(occurrences, zone), [occurrences, zone]);

  const feedOf = (id: string) => props.settings.calendarFeeds.find((feed) => `feed:${feed.id}` === id);
  const calendarOfItem = (item: DisplayItem) => Object.keys(item.occurrence.event.calendarIds)[0] ?? '';
  const colorOf = (item: DisplayItem) => {
    const id = calendarOfItem(item);
    return calendarColor(feedOf(id)?.color ?? byId.get(id)?.color ?? item.occurrence.event.color);
  };
  const isFeed = (item: DisplayItem) => calendarOfItem(item).startsWith('feed:');
  const lockedItem = (item: DisplayItem) => {
    if (isFeed(item)) return true;
    const calendar = byId.get(calendarOfItem(item));
    return Boolean(calendar && !canWrite(calendar));
  };

  const go = (change: Partial<Route>) => {
    props.navigate({ ...route, ...change });
  };
  const nowLocal = instantToLocal(now, zone);

  function defaultsAt(start: string, minutes = 60): FormDefaults {
    const calendar =
      calendars.find((entry) => entry.isDefault && canWrite(entry)) ?? calendars.find(canWrite);
    return {
      calendarId: calendar?.id ?? '',
      timeZone: zone,
      start,
      minutes,
      reminder: props.settings.defaultReminderMinutes,
    };
  }

  function create(day: string, minute: number) {
    const hours = String(Math.floor(minute / 60)).padStart(2, '0');
    const minutes = String(minute % 60).padStart(2, '0');
    setEditing({
      event: null,
      occurrence: null,
      defaults: defaultsAt(`${day}T${hours}:${minutes}:00`),
      readOnly: false,
    });
  }

  function open(item: DisplayItem) {
    const occurrence = item.occurrence;
    const master = isFeed(item)
      ? occurrence.event
      : state.objects.find((object) => object.id === occurrence.eventId);
    if (!master) return;
    setEditing({
      event: master,
      occurrence,
      defaults: defaultsAt(occurrence.localStart),
      readOnly: lockedItem(item),
    });
  }

  async function guarded(action: () => Promise<void>) {
    try {
      await action();
    } catch {
      props.onToast(t.saveFailed);
    }
  }

  function master(item: DisplayItem): CalendarEvent | undefined {
    return state.objects.find((object) => object.id === item.occurrence.eventId);
  }

  function change(item: DisplayItem, patch: Record<string, unknown>) {
    const event = master(item);
    if (!event) return Promise.resolve();
    if (item.occurrence.recurrenceId === null) return controller.patchObject(event.id, patch);
    return controller.editOccurrence(event, item.occurrence, patch, 'this', zone);
  }

  const dialog = editing ? (
    <EventDialog
      t={t}
      locale={locale}
      zone={zone}
      calendars={calendars.filter(canWrite)}
      me={props.me}
      addresses={props.addresses}
      event={editing.event}
      occurrence={editing.occurrence}
      defaults={editing.defaults}
      readOnly={editing.readOnly}
      online={state.online}
      suggest={(text) => props.people?.suggest(text) ?? Promise.resolve([])}
      resources={props.principals ? () => props.principals?.resources() ?? Promise.resolve([]) : null}
      own={(from, to) => busyFromOccurrences(expandEvents(objects, from, to, zone), props.addresses)}
      busyOf={async (address, from, to): Promise<Period[] | null> => {
        const person = await props.principals?.byEmail(address).catch(() => null);
        if (!person || !props.principals) return null;
        return busyFromServer(
          await props.principals.availability(person.id, from.toISOString(), to.toISOString()),
        );
      }}
      onClose={() => {
        setEditing(null);
      }}
      onSave={(input, scope) => saveEvent(input, scope, editing)}
      onDelete={async (scope) => {
        const event = editing.event;
        if (!event) return;
        if (scope && editing.occurrence)
          await controller.removeOccurrence(event, editing.occurrence, scope, zone);
        else await controller.removeObject(event.id);
      }}
      onRespond={async (key, status, comment) => {
        if (editing.event) await controller.respond(editing.event, key, status, comment);
      }}
    />
  ) : null;

  async function saveEvent(input: EventInput, scope: SeriesScope | null, current: Editing) {
    const event = current.event;
    const occurrence = current.occurrence;
    if (!event || !occurrence || scope === null || occurrence.recurrenceId === null) {
      await controller.saveEvent(input, event ?? undefined);
      return;
    }
    const own = changesBetween(occurrence.event, input);
    if (scope === 'all') {
      const shift = diffMinutes(input.start ?? occurrence.localStart, occurrence.localStart);
      const shifted = { ...input, start: addMinutesLocal(event.start ?? occurrence.localStart, shift) };
      await controller.editOccurrence(event, occurrence, changesBetween(event, shifted), 'all', zone);
      return;
    }
    if (scope === 'this') Reflect.deleteProperty(own, 'recurrenceRule');
    await controller.editOccurrence(event, occurrence, own, scope, zone);
  }

  if (!state.loaded) return <ModuleSkeleton t={t} label={t.calendar} />;

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <CalendarRail
        t={t}
        calendars={calendars}
        feeds={props.settings.calendarFeeds}
        hiddenFeeds={state.hiddenFeeds}
        online={state.online}
        onToggle={(calendar) => {
          void guarded(() =>
            controller.updateCalendar(calendar.id, { isVisible: calendar.isVisible === false }),
          );
        }}
        onToggleFeed={(feed) => {
          controller.setFeedHidden(feed.id, !state.hiddenFeeds.includes(feed.id));
        }}
        onManage={(calendar) => {
          setManaging(calendar ?? 'new');
        }}
        onImport={(file, calendarId) => {
          void file.text().then(
            (text) =>
              controller.importIcs(text, calendarId, zone).then(
                (count) => {
                  props.onToast(t.calendarImported.replace('{count}', String(count)));
                },
                () => {
                  props.onToast(t.calendarImportFailed);
                },
              ),
            () => {
              props.onToast(t.calendarImportFailed);
            },
          );
        }}
        onExport={(calendarId) => {
          download(
            'calendar.ics',
            'text/calendar',
            controller.exportIcs(calendarId ? [calendarId] : [], t.calendar),
          );
        }}
        onSubscribe={async (name, url) => {
          const feed: CalendarFeed = {
            id: crypto.randomUUID(),
            name,
            url,
            color: FEED_COLORS[props.settings.calendarFeeds.length % FEED_COLORS.length] ?? 'gray',
          };
          const next = [...props.settings.calendarFeeds, feed];
          await controller.refreshFeeds(next, true);
          if (!controller.snapshot().feeds.some((entry) => entry.id === feed.id))
            throw new Error('feed not read');
          await props.updateFeeds(next);
        }}
        onUnsubscribe={(feed) => {
          void props.updateFeeds(props.settings.calendarFeeds.filter((entry) => entry.id !== feed.id));
        }}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2">
          <button
            type="button"
            className="rounded-lg border border-line px-3 py-1.5 hover:bg-hover"
            onClick={() => {
              go({ date: null });
            }}
          >
            {t.today}
          </button>
          <button
            type="button"
            aria-label={t.previous}
            className="rounded-lg px-3 py-1.5 hover:bg-hover"
            onClick={() => {
              go({ date: stepAnchor(view, anchor, -1) });
            }}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label={t.next}
            className="rounded-lg px-3 py-1.5 hover:bg-hover"
            onClick={() => {
              go({ date: stepAnchor(view, anchor, 1) });
            }}
          >
            ›
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold" aria-live="polite">
            {rangeTitle(view, range.days, locale)}
          </h1>
          <div
            role="group"
            aria-label={t.calendarView}
            className="flex overflow-hidden rounded-lg border border-line"
          >
            {CALENDAR_VIEWS.map((entry: CalendarView) => (
              <button
                key={entry}
                type="button"
                aria-pressed={view === entry}
                className={`px-3 py-1.5 ${view === entry ? 'bg-selected font-semibold' : 'hover:bg-hover'}`}
                onClick={() => {
                  go({ view: entry });
                }}
              >
                {t[`calendarView_${entry}` as MessageKey]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="rounded-lg px-3 py-1.5 text-accent hover:bg-hover"
            onClick={props.onOpenBooking}
          >
            {t.bookingPages}
          </button>
          <button
            type="button"
            className="rounded-xl bg-accent px-4 py-1.5 font-semibold text-on-accent"
            onClick={() => {
              const minute =
                Math.ceil((Number(nowLocal.slice(11, 13)) * 60 + Number(nowLocal.slice(14, 16)) + 1) / 30) *
                30;
              create(route.date ?? today, Math.min(minute, 1_410));
            }}
          >
            {t.addEvent}
          </button>
        </header>
        <OfflineNotice t={t} pending={state.pending} online={state.online} />
        {state.failed ? <ModuleError t={t} onRetry={() => void controller.sync()} /> : null}
        {state.rejected > 0 ? (
          <p
            role="alert"
            className="mx-5 mt-3 flex items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2"
          >
            <span>{t.calendarRejected.replace('{count}', String(state.rejected))}</span>
            <button
              type="button"
              className="text-accent"
              onClick={() => {
                controller.clearRejected();
              }}
            >
              {t.dismiss}
            </button>
          </p>
        ) : null}
        {view === 'month' ? (
          <MonthGrid
            t={t}
            anchor={anchor}
            weekStartsOn={props.settings.weekStartsOn}
            items={items}
            today={today}
            locale={locale}
            colorOf={colorOf}
            locked={lockedItem}
            onCreate={(day) => {
              create(day, 540);
            }}
            onOpen={open}
            onOpenDay={(day) => {
              go({ view: 'day', date: day });
            }}
            onMove={(item, start) => {
              void guarded(() => change(item, moveStartPatch(item, start, zone)));
            }}
          />
        ) : view === 'agenda' ? (
          <AgendaList
            t={t}
            days={range.days}
            items={items}
            today={today}
            locale={locale}
            colorOf={colorOf}
            onOpen={open}
          />
        ) : (
          <TimeGrid
            t={t}
            days={range.days}
            items={items}
            today={today}
            nowLocal={nowLocal}
            locale={locale}
            colorOf={colorOf}
            locked={lockedItem}
            onCreate={create}
            onOpen={open}
            onMove={(item, start) => {
              void guarded(() => change(item, moveStartPatch(item, start, zone)));
            }}
            onResize={(item, end) => {
              void guarded(() =>
                change(item, { duration: formatDuration(resizeDurationMinutes(item, end)) }),
              );
            }}
          />
        )}
      </div>
      {dialog}
      {managing ? (
        <CalendarManager
          t={t}
          calendar={managing === 'new' ? null : managing}
          principals={props.principals}
          online={state.online}
          onClose={() => {
            setManaging(null);
          }}
          onCreate={async (name, color) => {
            await controller.createCalendar(name, color);
          }}
          onUpdate={(id, patch) => controller.updateCalendar(id, patch)}
          onRemove={(id) => controller.removeCalendar(id)}
          onShare={(id, principalId, access: CalendarAccess | null) =>
            controller.shareCalendar(id, principalId, access ? CALENDAR_ACCESS[access] : null)
          }
        />
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
