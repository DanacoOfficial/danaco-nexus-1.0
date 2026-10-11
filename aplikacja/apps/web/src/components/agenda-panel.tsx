'use client';

import type { CalendarApi, CalendarEvent } from '@nexus-mail/jmap-client';
import { useCallback, useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { panelFrame } from './panel-frame';

const DAY_MS = 86_400_000;

/** The UTC range of the seven days starting at local midnight of `now`. */
export function weekRange(now: Date): { after: string; before: string } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return { after: start.toISOString(), before: new Date(start.getTime() + 7 * DAY_MS).toISOString() };
}

/** Minutes of an ISO 8601 duration such as `PT1H30M` (days and seconds are not used by the form). */
export function durationMinutes(duration: string | undefined): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?$/.exec(duration ?? '');
  return match ? Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0) : 0;
}

export interface AgendaPanelProps {
  t: Record<MessageKey, string>;
  api: Pick<CalendarApi, 'calendars' | 'events' | 'save' | 'remove' | 'respond'>;
  timeZone: string;
  /**
   * The signed-in user's addresses (account and mailbox identities), to find the invitations waiting for
   * an answer: guests are invited at a mailbox address, which need not be the sign-in address.
   */
  me: string | readonly string[];
  now?: () => Date;
  onClose: () => void;
  /** Changes when the data changed on another device; the panel then loads again. */
  revision?: number;
  /** A page of the app instead of a floating window. */
  embedded?: boolean;
}

const defaultNow = () => new Date();

/** The coming week of the default calendar, with a form for new events. */
/** The participant key of `me` in an event whose invitation still waits for an answer. */
export function pendingInvitation(event: CalendarEvent, me: string | readonly string[]): string | undefined {
  const addresses = new Set(
    (typeof me === 'string' ? [me] : me).map((entry) => `mailto:${entry.toLowerCase()}`),
  );
  return Object.entries(event.participants ?? {}).find(
    ([, participant]) =>
      addresses.has(participant.calendarAddress.toLowerCase()) &&
      participant.participationStatus === 'needs-action',
  )?.[0];
}

export function AgendaPanel({
  t,
  api,
  revision = 0,
  timeZone,
  me,
  now = defaultNow,
  onClose,
  embedded,
}: AgendaPanelProps) {
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('');
  const [minutes, setMinutes] = useState('60');

  const load = useCallback(() => {
    const range = weekRange(now());
    api.events(range.after, range.before).then(
      (found) => {
        setEvents(found.filter((event) => event['@type'] !== 'Task'));
      },
      () => {
        setProblem(t.error);
      },
    );
  }, [api, now, t.error, revision]);

  useEffect(load, [load]);

  async function add() {
    if (!title.trim() || !start) {
      setProblem(t.eventInvalid);
      return;
    }
    try {
      const calendars = await api.calendars();
      const calendar = calendars.find((entry) => entry.isDefault) ?? calendars[0];
      if (!calendar) throw new Error('no calendar');
      await api.save({
        calendarIds: { [calendar.id]: true },
        title: title.trim(),
        start: `${start}:00`,
        timeZone,
        duration: `PT${String(Number(minutes) || 60)}M`,
      });
      setTitle('');
      setStart('');
      setProblem(null);
      load();
    } catch {
      setProblem(t.saveFailed);
    }
  }

  const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
  return (
    <section
      aria-labelledby="nm-agenda-title"
      {...panelFrame(
        embedded,
        'nm-enter fixed top-16 right-6 flex max-h-[80vh] w-[min(520px,calc(100vw-2rem))] flex-col gap-3 overflow-auto rounded-2xl border border-line bg-raised p-5 shadow-xl',
      )}
    >
      <h2 id="nm-agenda-title" className="text-lg font-semibold">
        {t.calendar}
      </h2>
      {events === null && !problem ? <p className="text-muted">{t.loading}</p> : null}
      {events?.length === 0 ? <p className="text-muted">{t.noEvents}</p> : null}
      <ol className="flex flex-col gap-2">
        {(events ?? []).map((event) => (
          <li
            key={event.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2"
          >
            <span>
              <span className="font-semibold">{event.title}</span>{' '}
              <time className="text-muted" dateTime={event.start}>
                {(event.start ?? '').slice(0, 16).replace('T', ' ')}
              </time>{' '}
              <span className="text-muted">({String(durationMinutes(event.duration))} min)</span>
            </span>
            {(() => {
              const invited = pendingInvitation(event, me);
              if (!invited) return null;
              return (['accepted', 'declined'] as const).map((answer) => (
                <button
                  key={answer}
                  type="button"
                  className="rounded-lg px-2 py-1 text-accent hover:bg-hover"
                  onClick={() => {
                    api.respond(event.id, invited, answer).then(load, () => {
                      setProblem(t.saveFailed);
                    });
                  }}
                >
                  {answer === 'accepted' ? t.accept : t.decline}
                </button>
              ));
            })()}
            <button
              type="button"
              aria-label={`${t.delete} ${event.title}`}
              onClick={() => {
                api.remove(event.id).then(load, () => {
                  setProblem(t.saveFailed);
                });
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <label className="flex flex-col">
          <span className="text-muted">{t.eventTitle}</span>
          <input
            className={input}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col">
          <span className="text-muted">{t.eventStart}</span>
          <input
            type="datetime-local"
            className={input}
            value={start}
            onChange={(event) => {
              setStart(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col">
          <span className="text-muted">{t.eventMinutes}</span>
          <input
            type="number"
            min="5"
            step="5"
            className={`${input} w-24`}
            value={minutes}
            onChange={(event) => {
              setMinutes(event.target.value);
            }}
          />
        </label>
        <button type="submit" className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent">
          {t.addEvent}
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
