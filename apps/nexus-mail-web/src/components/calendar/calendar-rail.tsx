// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/calendar-rail.tsx
// Responsibility:   Implements calendar-rail.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { Calendar, CalendarFeed } from '@nexus-mail/jmap-client';
import { useRef, useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { Dialog } from '../dialog';
import { calendarColor } from './format';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

export interface CalendarRailProps {
  t: Record<MessageKey, string>;
  calendars: readonly Calendar[];
  feeds: readonly CalendarFeed[];
  hiddenFeeds: readonly string[];
  online: boolean;
  onToggle: (calendar: Calendar) => void;
  onToggleFeed: (feed: CalendarFeed) => void;
  onManage: (calendar: Calendar | null) => void;
  onImport: (file: File, calendarId: string) => void;
  onExport: (calendarId: string | null) => void;
  onSubscribe: (name: string, url: string) => Promise<void>;
  onUnsubscribe: (feed: CalendarFeed) => void;
}

/** The calendars of the person and the ones from the web: visibility, colour, import, export and subscriptions. */
export function CalendarRail(props: CalendarRailProps) {
  const { t } = props;
  const [subscribing, setSubscribing] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const target = props.calendars.find((calendar) => calendar.isDefault) ?? props.calendars[0];
  const own = props.calendars.filter((calendar) => !calendar.myRights || calendar.myRights.mayAdmin);
  const others = props.calendars.filter((calendar) => !own.includes(calendar));

  const list = (calendars: readonly Calendar[]) =>
    calendars.map((calendar) => (
      <li key={calendar.id} className="flex items-center gap-1">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1 hover:bg-hover">
          <input
            type="checkbox"
            checked={calendar.isVisible !== false}
            disabled={!props.online}
            onChange={() => {
              props.onToggle(calendar);
            }}
          />
          <span
            aria-hidden="true"
            className="size-3 shrink-0 rounded-full"
            style={{ background: calendarColor(calendar.color) }}
          />
          <span className="truncate">{calendar.name}</span>
        </label>
        <button
          type="button"
          aria-label={`${t.calendarEdit}: ${calendar.name}`}
          className="rounded px-2 py-1 text-muted hover:bg-hover"
          onClick={() => {
            props.onManage(calendar);
          }}
        >
          ⋯
        </button>
      </li>
    ));

  return (
    <aside
      aria-label={t.calendars}
      className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-b border-line p-3 lg:w-64 lg:border-r lg:border-b-0"
    >
      <section className="flex flex-col gap-1">
        <h2 className="font-semibold">{t.calendarsMine}</h2>
        <ul className="flex flex-col">{list(own)}</ul>
        <button
          type="button"
          disabled={!props.online}
          className="self-start rounded-lg px-2 py-1 text-accent hover:bg-hover disabled:text-muted"
          onClick={() => {
            props.onManage(null);
          }}
        >
          {t.calendarNew}
        </button>
      </section>
      {others.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h2 className="font-semibold">{t.calendarsShared}</h2>
          <ul className="flex flex-col">{list(others)}</ul>
        </section>
      ) : null}
      <section className="flex flex-col gap-1">
        <h2 className="font-semibold">{t.calendarsWeb}</h2>
        <ul className="flex flex-col">
          {props.feeds.map((feed) => (
            <li key={feed.id} className="flex items-center gap-1">
              <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1 hover:bg-hover">
                <input
                  type="checkbox"
                  checked={!props.hiddenFeeds.includes(feed.id)}
                  onChange={() => {
                    props.onToggleFeed(feed);
                  }}
                />
                <span
                  aria-hidden="true"
                  className="size-3 shrink-0 rounded-full"
                  style={{ background: calendarColor(feed.color) }}
                />
                <span className="truncate">{feed.name}</span>
              </label>
              <button
                type="button"
                aria-label={`${t.calendarUnsubscribe}: ${feed.name}`}
                className="rounded px-2 py-1 text-muted hover:bg-hover"
                onClick={() => {
                  props.onUnsubscribe(feed);
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="self-start rounded-lg px-2 py-1 text-accent hover:bg-hover"
          onClick={() => {
            setSubscribing(true);
          }}
        >
          {t.calendarSubscribe}
        </button>
      </section>
      <section className="flex flex-wrap gap-2">
        <input
          ref={picker}
          type="file"
          accept=".ics,text/calendar"
          className="hidden"
          aria-label={t.calendarImport}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file && target) props.onImport(file, target.id);
            event.target.value = '';
          }}
        />
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-1.5 hover:bg-hover"
          onClick={() => picker.current?.click()}
        >
          {t.calendarImport}
        </button>
        <button
          type="button"
          className="rounded-lg border border-line px-3 py-1.5 hover:bg-hover"
          onClick={() => {
            props.onExport(null);
          }}
        >
          {t.calendarExport}
        </button>
      </section>
      {subscribing ? (
        <Dialog
          title={t.calendarSubscribe}
          closeLabel={t.close}
          onClose={() => {
            setSubscribing(false);
          }}
        >
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              props.onSubscribe(name.trim() || url.trim(), url.trim().replace(/^webcal:/i, 'https:')).then(
                () => {
                  setSubscribing(false);
                  setName('');
                  setUrl('');
                },
                () => {
                  setProblem(t.calendarSubscribeFailed);
                },
              );
            }}
          >
            <p className="text-muted">{t.calendarSubscribeHint}</p>
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.calendarFeedUrl}</span>
              <input
                data-autofocus
                required
                type="text"
                inputMode="url"
                className={field}
                placeholder="https://"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.calendarName}</span>
              <input
                className={field}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                }}
              />
            </label>
            {problem ? (
              <p role="alert" className="text-danger">
                {problem}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg px-4 py-2 hover:bg-hover"
                onClick={() => {
                  setSubscribing(false);
                }}
              >
                {t.cancel}
              </button>
              <button type="submit" className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
                {t.calendarSubscribe}
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}
    </aside>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
