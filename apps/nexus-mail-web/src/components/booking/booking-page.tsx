// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/booking/booking-page.tsx
// Responsibility:   Implements booking-page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { addDaysLocal, monthMatrix } from '@nexus-mail/domain';
import { type SyntheticEvent, useEffect, useMemo, useState } from 'react';
import { type Locale, messages } from '../../i18n/messages';

interface PublicPage {
  slug: string;
  title: string;
  description: string;
  owner: string;
  durationMinutes: number;
  timeZone: string;
  location: string;
  maxDaysAhead: number;
  days: number[];
}

type Load =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'unavailable' }
  | { state: 'ready'; page: PublicPage };

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

function dayOf(date: Date, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return parts;
}

/** The public page of a person's bookings: pick a day and a time, give a name and an address, and the invitation arrives. */
export function BookingPage({ slug, locale }: { slug: string; locale: Locale }) {
  const t = messages(locale);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [month, setMonth] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [website, setWebsite] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const visitorZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const dateLocale = locale === 'en' ? 'en-US' : 'pl-PL';

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/booking/${encodeURIComponent(slug)}`).then(
      async (response) => {
        if (cancelled) return;
        if (response.status === 404) setLoad({ state: 'missing' });
        else if (!response.ok) setLoad({ state: 'unavailable' });
        else {
          const body = (await response.json()) as { page: PublicPage };
          setLoad({ state: 'ready', page: body.page });
          setMonth(dayOf(new Date(), body.page.timeZone).slice(0, 8) + '01');
        }
      },
      () => {
        if (!cancelled) setLoad({ state: 'unavailable' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!day) return undefined;
    let cancelled = false;
    setSlots(null);
    setSlot(null);
    fetch(`/api/booking/${encodeURIComponent(slug)}?date=${day}`).then(
      async (response) => {
        if (cancelled) return;
        if (!response.ok) {
          setSlots([]);
          setProblem(t.bookingUnavailableNow);
          return;
        }
        setProblem(null);
        setSlots(((await response.json()) as { slots: string[] }).slots);
      },
      () => {
        if (!cancelled) setProblem(t.bookingUnavailableNow);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [day, slug, t.bookingUnavailableNow]);

  if (load.state === 'loading')
    return (
      <main className="grid min-h-full place-items-center p-8 text-muted" role="status">
        {t.loading}
      </main>
    );
  if (load.state !== 'ready')
    return (
      <main className="grid min-h-full place-items-center p-8 text-center">
        <p role="alert" className="text-lg">
          {load.state === 'missing' ? t.bookingMissing : t.bookingUnavailable}
        </p>
      </main>
    );

  const page = load.page;
  const today = dayOf(new Date(), page.timeZone);
  const last = dayOf(new Date(Date.now() + page.maxDaysAhead * 86_400_000), page.timeZone);
  const weeks = monthMatrix(month ?? today, 1);
  const monthName = new Intl.DateTimeFormat(dateLocale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${(month ?? today).slice(0, 7)}-15T12:00:00Z`));
  const timeFormat = new Intl.DateTimeFormat(dateLocale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: visitorZone,
  });

  function submit(event: SyntheticEvent) {
    event.preventDefault();
    if (!slot) return;
    setBusy(true);
    setProblem(null);
    fetch(`/api/booking/${encodeURIComponent(slug)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'nexus' },
      body: JSON.stringify({ slot, name, email, note, website }),
    }).then(
      (response) => {
        setBusy(false);
        if (response.status === 201 || response.ok) setDone(slot);
        else if (response.status === 409) {
          setProblem(t.bookingTaken);
          setSlot(null);
          setDay(day);
        } else if (response.status === 429) setProblem(t.bookingTooMany);
        else setProblem(t.bookingFailed);
      },
      () => {
        setBusy(false);
        setProblem(t.bookingFailed);
      },
    );
  }

  if (done)
    return (
      <main className="mx-auto grid min-h-full max-w-xl place-items-center gap-3 p-8 text-center">
        <h1 className="text-2xl font-semibold">{t.bookingDone}</h1>
        <p>
          {new Intl.DateTimeFormat(dateLocale, {
            dateStyle: 'full',
            timeStyle: 'short',
            timeZone: visitorZone,
          }).format(new Date(done))}
        </p>
        <p className="text-muted">{t.bookingDoneHint.replace('{email}', email)}</p>
      </main>
    );

  return (
    <main className="mx-auto flex min-h-full max-w-4xl flex-col gap-6 p-6 md:flex-row">
      <section className="flex flex-col gap-2 md:w-72">
        <p className="text-muted">{page.owner}</p>
        <h1 className="text-2xl font-semibold">{page.title || page.owner}</h1>
        <p>{t.bookingDuration.replace('{minutes}', String(page.durationMinutes))}</p>
        {page.location ? <p>{page.location}</p> : null}
        {page.description ? <p className="whitespace-pre-wrap text-muted">{page.description}</p> : null}
        <p className="text-xs text-muted">{t.bookingZone.replace('{zone}', visitorZone)}</p>
      </section>
      <section className="flex flex-1 flex-col gap-4" aria-label={t.bookingPick}>
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label={t.previous}
            className="rounded-lg px-3 py-1.5 hover:bg-hover"
            onClick={() => {
              setMonth(`${addDaysLocal(`${(month ?? today).slice(0, 7)}-01T00:00:00`, -1).slice(0, 7)}-01`);
            }}
          >
            ‹
          </button>
          <h2 className="font-semibold capitalize">{monthName}</h2>
          <button
            type="button"
            aria-label={t.next}
            className="rounded-lg px-3 py-1.5 hover:bg-hover"
            onClick={() => {
              setMonth(`${addDaysLocal(`${(month ?? today).slice(0, 7)}-28T00:00:00`, 5).slice(0, 7)}-01`);
            }}
          >
            ›
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={monthName}>
          {weeks.flat().map((date) => {
            const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
            const open =
              date >= today &&
              date <= last &&
              page.days.includes(weekday) &&
              date.slice(0, 7) === (month ?? today).slice(0, 7);
            return (
              <button
                key={date}
                type="button"
                disabled={!open}
                aria-pressed={day === date}
                className={`rounded-lg py-2 ${open ? 'hover:bg-hover' : 'text-muted opacity-40'} ${day === date ? 'bg-accent font-semibold text-on-accent hover:bg-accent' : ''}`}
                onClick={() => {
                  setDay(date);
                }}
              >
                {Number(date.slice(8, 10))}
              </button>
            );
          })}
        </div>
        {day ? (
          <div className="flex flex-col gap-2">
            {slots === null ? (
              <p className="text-muted" role="status">
                {t.loading}
              </p>
            ) : slots.length === 0 ? (
              <p className="text-muted">{t.bookingNoSlots}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {slots.map((entry) => (
                  <li key={entry}>
                    <button
                      type="button"
                      aria-pressed={slot === entry}
                      className={`rounded-lg border px-4 py-2 ${slot === entry ? 'border-accent bg-accent text-on-accent' : 'border-line hover:bg-hover'}`}
                      onClick={() => {
                        setSlot(entry);
                      }}
                    >
                      {timeFormat.format(new Date(entry))}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
        {slot ? (
          <form className="flex flex-col gap-3" onSubmit={submit}>
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.bookingName}</span>
              <input
                required
                className={field}
                value={name}
                autoComplete="name"
                onChange={(event) => {
                  setName(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.contactEmail}</span>
              <input
                required
                type="email"
                className={field}
                value={email}
                autoComplete="email"
                onChange={(event) => {
                  setEmail(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.bookingNote}</span>
              <textarea
                className={`${field} min-h-20`}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                }}
              />
            </label>
            <label aria-hidden="true" className="absolute -left-[9999px]">
              <input
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => {
                  setWebsite(event.target.value);
                }}
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
            >
              {t.bookingConfirm}
            </button>
          </form>
        ) : null}
        {problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null}
      </section>
    </main>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
