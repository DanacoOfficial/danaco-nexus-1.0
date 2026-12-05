// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/booking-section.tsx
// Responsibility:   Implements booking-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  BOOKING_DURATIONS,
  BOOKING_SLUG,
  type BookingPage,
  DEFAULT_BOOKING_PAGE,
  parseBookingPage,
  timeZoneChoices,
} from '@nexus-mail/domain';
import { useEffect, useMemo, useState } from 'react';
import type { SettingsContext } from './context';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function clock(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

function minutes(text: string): number {
  const [hours = '0', rest = '0'] = text.split(':');
  return Number(hours) * 60 + Number(rest);
}

/** The person's booking page: when others may book, for how long, and the address to share. */
export function BookingSection({ t, locale, calendars, zone }: SettingsContext) {
  const [page, setPage] = useState<BookingPage | null | undefined>(undefined);
  const [active, setActive] = useState(false);
  const [draft, setDraft] = useState<BookingPage>(() => ({
    ...DEFAULT_BOOKING_PAGE,
    slug: '',
    timeZone: zone,
  }));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const zones = useMemo(() => timeZoneChoices(), []);
  const weekdayName = (day: number) =>
    new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, 9, 4 + day, 12)),
    );

  useEffect(() => {
    fetch('/api/booking').then(
      async (response) => {
        if (!response.ok) {
          setPage(null);
          return;
        }
        const body = (await response.json()) as { page: BookingPage | null; active?: boolean };
        setPage(body.page);
        setActive(Boolean(body.active));
        if (body.page) setDraft(body.page);
      },
      () => {
        setPage(null);
        setProblem(t.error);
      },
    );
  }, [t.error]);

  if (page === undefined)
    return (
      <p role="status" className="text-muted">
        {t.loading}
      </p>
    );

  const patch = (change: Partial<BookingPage>) => {
    setDraft((current) => ({ ...current, ...change }));
  };
  const address = `${window.location.origin}/book/${draft.slug}`;

  async function save() {
    if (!BOOKING_SLUG.test(draft.slug)) {
      setProblem(t.bookingSlugInvalid);
      return;
    }
    if (!parseBookingPage(draft)) {
      setProblem(t.bookingHoursInvalid);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch('/api/booking', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-requested-with': 'nexus' },
        body: JSON.stringify(draft),
      });
      if (response.status === 409) setProblem(t.bookingSlugTaken);
      else if (!response.ok) setProblem(t.saveFailed);
      else {
        const body = (await response.json()) as { page: BookingPage };
        setPage(body.page);
        setActive(true);
      }
    } catch {
      setProblem(t.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      const response = await fetch('/api/booking', {
        method: 'DELETE',
        headers: { 'x-requested-with': 'nexus' },
      });
      if (response.ok) {
        setPage(null);
        setActive(false);
        setDraft({ ...DEFAULT_BOOKING_PAGE, slug: '', timeZone: zone });
      } else setProblem(t.saveFailed);
    } catch {
      setProblem(t.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="flex max-w-2xl flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <p className="text-muted">{t.bookingIntro}</p>
      <div className="flex flex-col gap-1">
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.bookingSlug}</span>
          <input
            className={field}
            value={draft.slug}
            aria-describedby="nm-booking-slug-hint"
            onChange={(event) => {
              patch({ slug: event.target.value.toLowerCase() });
            }}
          />
        </label>
        {/* The rule is a description of the field, not part of its name. */}
        <span id="nm-booking-slug-hint" className="text-xs text-muted">
          {t.bookingSlugHint}
        </span>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.bookingTitle}</span>
        <input
          className={field}
          value={draft.title}
          onChange={(event) => {
            patch({ title: event.target.value });
          }}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.eventDescription}</span>
        <textarea
          className={`${field} min-h-20`}
          value={draft.description}
          onChange={(event) => {
            patch({ description: event.target.value });
          }}
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.bookingLength}</span>
          <select
            className={field}
            value={draft.durationMinutes}
            onChange={(event) => {
              patch({ durationMinutes: Number(event.target.value) });
            }}
          >
            {[...new Set([...BOOKING_DURATIONS, draft.durationMinutes])]
              .sort((a, b) => a - b)
              .map((entry) => (
                <option key={entry} value={entry}>
                  {t.bookingMinutes.replace('{minutes}', String(entry))}
                </option>
              ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.bookingBuffer}</span>
          <input
            type="number"
            min={0}
            max={120}
            step={5}
            className={`${field} w-28`}
            value={draft.bufferMinutes}
            onChange={(event) => {
              patch({ bufferMinutes: Number(event.target.value) });
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.bookingNotice}</span>
          <input
            type="number"
            min={0}
            step={30}
            className={`${field} w-32`}
            value={draft.minNoticeMinutes}
            onChange={(event) => {
              patch({ minNoticeMinutes: Number(event.target.value) });
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.bookingHorizon}</span>
          <input
            type="number"
            min={1}
            max={365}
            className={`${field} w-28`}
            value={draft.maxDaysAhead}
            onChange={(event) => {
              patch({ maxDaysAhead: Number(event.target.value) });
            }}
          />
        </label>
      </div>
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-1 text-muted">{t.bookingDays}</legend>
        {DAY_ORDER.map((day) => (
          <button
            key={day}
            type="button"
            aria-pressed={draft.days.includes(day)}
            className={`rounded-full border px-3 py-1 ${draft.days.includes(day) ? 'border-accent bg-accent text-on-accent' : 'border-line'}`}
            onClick={() => {
              patch({
                days: draft.days.includes(day)
                  ? draft.days.filter((entry) => entry !== day)
                  : [...draft.days, day].sort(),
              });
            }}
          >
            {weekdayName(day)}
          </button>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.bookingFrom}</span>
          <input
            type="time"
            className={field}
            value={clock(draft.startMinute)}
            onChange={(event) => {
              patch({ startMinute: minutes(event.target.value) });
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.bookingTo}</span>
          <input
            type="time"
            className={field}
            value={clock(draft.endMinute === 1_440 ? 1_439 : draft.endMinute)}
            onChange={(event) => {
              patch({ endMinute: minutes(event.target.value) });
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.eventZone}</span>
          <select
            className={field}
            value={draft.timeZone}
            onChange={(event) => {
              patch({ timeZone: event.target.value });
            }}
          >
            {[...new Set([draft.timeZone, ...zones])].map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.eventCalendar}</span>
          <select
            className={field}
            value={draft.calendarId ?? ''}
            onChange={(event) => {
              patch({ calendarId: event.target.value || null });
            }}
          >
            <option value="">{t.bookingDefaultCalendar}</option>
            {calendars.map((calendar) => (
              <option key={calendar.id} value={calendar.id}>
                {calendar.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-muted">{t.eventLocation}</span>
          <input
            className={field}
            value={draft.location}
            onChange={(event) => {
              patch({ location: event.target.value });
            }}
          />
        </label>
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={draft.enabled}
          onChange={(event) => {
            patch({ enabled: event.target.checked });
          }}
        />
        {t.bookingEnabled}
      </label>
      {page ? (
        <p className="rounded-lg bg-subtle px-3 py-2">
          {active ? t.bookingActive : t.bookingInactive}{' '}
          <a className="text-accent underline" href={address} target="_blank" rel="noopener noreferrer">
            {address}
          </a>
        </p>
      ) : null}
      <p className="text-xs text-muted">{t.bookingSessionNote}</p>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
        >
          {page ? t.save : t.bookingPublish}
        </button>
        {page ? (
          <button
            type="button"
            disabled={busy}
            className="rounded-lg px-4 py-2 text-danger hover:bg-hover"
            onClick={() => {
              void remove();
            }}
          >
            {t.bookingRemove}
          </button>
        ) : null}
      </div>
    </form>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
