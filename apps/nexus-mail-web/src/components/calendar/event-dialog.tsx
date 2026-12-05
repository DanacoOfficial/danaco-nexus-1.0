// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/event-dialog.tsx
// Responsibility:   Implements event-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { Calendar, CalendarEvent, DirectoryEntry, EventInput } from '@nexus-mail/jmap-client';
import {
  instantToLocal,
  type Occurrence,
  type Period,
  timeZoneChoices,
  WEEKDAYS,
  zonedToInstant,
} from '@nexus-mail/domain';
import { useMemo, useState } from 'react';
import type { SeriesScope } from '@nexus-mail/client-core';
import type { Suggestion } from '@nexus-mail/client-core';
import type { MessageKey } from '../../i18n/messages';
import { Dialog } from '../dialog';
import {
  addParticipant,
  checkForm,
  emptyForm,
  type EventForm,
  eventFromForm,
  type FormDefaults,
  type FormProblem,
  formFromEvent,
  formTimes,
  removeParticipant,
} from './event-form';
import { ParticipantsField } from './participants-field';
import { RecurrenceEditor } from './recurrence-editor';
import { RemindersField } from './reminders-field';
import { SchedulingAssistant } from './scheduling-assistant';
import { SeriesScopeDialog } from './series-scope-dialog';
import { clockLabel, dayLabel } from './format';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';
const PROBLEMS: Record<FormProblem, MessageKey> = {
  title: 'eventTitleMissing',
  end: 'eventEndBeforeStart',
  until: 'eventUntilBeforeStart',
};

export interface EventDialogProps {
  t: Record<MessageKey, string>;
  locale: string;
  /** Zone of the screen. */
  zone: string;
  calendars: readonly Calendar[];
  me: { address: string; name?: string };
  /** Addresses of the person, to find the person's own place among the invited. */
  addresses: readonly string[];
  event: CalendarEvent | null;
  occurrence: Occurrence | null;
  defaults: FormDefaults;
  readOnly: boolean;
  online: boolean;
  suggest: (text: string) => Promise<Suggestion[]>;
  resources: (() => Promise<DirectoryEntry[]>) | null;
  own: (from: Date, to: Date) => Period[];
  busyOf: (address: string, from: Date, to: Date) => Promise<Period[] | null>;
  onSave: (input: EventInput, scope: SeriesScope | null) => Promise<void>;
  onDelete: (scope: SeriesScope | null) => Promise<void>;
  onRespond: (key: string, status: 'accepted' | 'declined' | 'tentative', comment: string) => Promise<void>;
  onClose: () => void;
}

/** Window of an event: every field of it, the repeat rule, the invited, and the assistant that finds a time. */
export function EventDialog(props: EventDialogProps) {
  const { t, locale, zone, event, occurrence } = props;
  const [form, setForm] = useState<EventForm>(() =>
    event ? formFromEvent(event, occurrence ?? undefined) : emptyForm(props.defaults),
  );
  const [tab, setTab] = useState<'details' | 'assistant'>('details');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<'edit' | 'delete' | null>(null);
  const [comment, setComment] = useState('');
  const zones = useMemo(() => timeZoneChoices(), []);
  const series = Boolean(event?.recurrenceRule) && occurrence?.recurrenceId !== null && occurrence !== null;
  const first = occurrence?.recurrenceId === event?.start;
  const mine = Object.entries(event?.participants ?? {}).find(([, entry]) =>
    props.addresses.some(
      (address) => `mailto:${address.toLowerCase()}` === entry.calendarAddress.toLowerCase(),
    ),
  );
  const organizerAddress = event?.organizerCalendarAddress?.toLowerCase();
  const isOrganizer =
    organizerAddress === undefined ||
    props.addresses.some((address) => `mailto:${address.toLowerCase()}` === organizerAddress);
  const guest = mine !== undefined && !isOrganizer;
  const locked = props.readOnly || guest;
  const times = formTimes(form);
  const eventZone = form.timeZone || zone;
  const inScreenZone =
    !form.allDay && eventZone !== zone ? instantToLocal(zonedToInstant(times.start, eventZone), zone) : null;
  const weekdayName = (day: (typeof WEEKDAYS)[number]) =>
    new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, 9, 4 + WEEKDAYS.indexOf(day), 12)),
    );

  const patch = (change: Partial<EventForm>) => {
    setForm((current) => ({ ...current, ...change }));
  };

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await action();
      props.onClose();
    } catch {
      setProblem(t.saveFailed);
      setBusy(false);
    }
  }

  function submit(scope: SeriesScope | null) {
    const found = checkForm(form);
    if (found) {
      setProblem(t[PROBLEMS[found]]);
      return;
    }
    void run(() => props.onSave(eventFromForm(form, event, props.me), scope));
  }

  return (
    <Dialog title={event ? t.eventEdit : t.eventNew} closeLabel={t.close} onClose={props.onClose} wide>
      {mine && guest ? (
        <div className="flex flex-col gap-2 rounded-lg bg-subtle p-3">
          <p className="font-semibold">
            {t.rsvpInvited.replace(
              '{name}',
              event?.participants?.['owner']?.name ??
                event?.organizerCalendarAddress?.replace(/^mailto:/i, '') ??
                '',
            )}
          </p>
          <textarea
            aria-label={t.rsvpComment}
            placeholder={t.rsvpComment}
            className={`${field} min-h-16`}
            value={comment}
            onChange={(entry) => {
              setComment(entry.target.value);
            }}
          />
          <div className="flex flex-wrap gap-2">
            {(['accepted', 'tentative', 'declined'] as const).map((status) => (
              <button
                key={status}
                type="button"
                disabled={busy || !props.online}
                aria-pressed={mine[1].participationStatus === status}
                className={`rounded-lg border px-3 py-1.5 ${mine[1].participationStatus === status ? 'border-accent bg-accent text-on-accent' : 'border-line hover:bg-hover'}`}
                onClick={() => {
                  void run(() => props.onRespond(mine[0], status, comment));
                }}
              >
                {t[`rsvp_${status}` as MessageKey]}
              </button>
            ))}
          </div>
          {props.online ? null : <p className="text-muted">{t.rsvpNeedsConnection}</p>}
        </div>
      ) : null}
      <div role="tablist" className="flex gap-1 border-b border-line">
        {(['details', 'assistant'] as const).map((entry) => (
          <button
            key={entry}
            type="button"
            role="tab"
            aria-selected={tab === entry}
            className={`px-3 py-2 ${tab === entry ? 'border-b-2 border-accent font-semibold' : 'text-muted'}`}
            onClick={() => {
              setTab(entry);
            }}
          >
            {entry === 'details' ? t.eventDetails : t.eventAssistant}
          </button>
        ))}
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={(entry) => {
          entry.preventDefault();
          if (series && event) setAsking('edit');
          else submit(null);
        }}
      >
        {tab === 'details' ? (
          <fieldset disabled={locked} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.eventTitle}</span>
              <input
                data-autofocus
                className={field}
                value={form.title}
                onChange={(entry) => {
                  patch({ title: entry.target.value });
                }}
              />
            </label>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-muted">{t.eventCalendar}</span>
                <select
                  className={field}
                  value={form.calendarId}
                  onChange={(entry) => {
                    patch({ calendarId: entry.target.value });
                  }}
                >
                  {props.calendars.map((calendar) => (
                    <option key={calendar.id} value={calendar.id}>
                      {calendar.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  checked={form.allDay}
                  onChange={(entry) => {
                    patch({ allDay: entry.target.checked });
                  }}
                />
                {t.allDay}
              </label>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-muted">{t.eventStart}</span>
                <input
                  type="date"
                  className={field}
                  value={form.startDate}
                  onChange={(entry) => {
                    const startDate = entry.target.value;
                    patch({ startDate, ...(form.endDate < startDate ? { endDate: startDate } : {}) });
                  }}
                />
              </label>
              {form.allDay ? null : (
                <input
                  type="time"
                  aria-label={t.eventStart}
                  className={field}
                  value={form.startTime}
                  onChange={(entry) => {
                    patch({ startTime: entry.target.value });
                  }}
                />
              )}
              <label className="flex flex-col gap-1">
                <span className="text-muted">{t.eventEnd}</span>
                <input
                  type="date"
                  className={field}
                  min={form.startDate}
                  value={form.endDate}
                  onChange={(entry) => {
                    patch({ endDate: entry.target.value });
                  }}
                />
              </label>
              {form.allDay ? null : (
                <input
                  type="time"
                  aria-label={t.eventEnd}
                  className={field}
                  value={form.endTime}
                  onChange={(entry) => {
                    patch({ endTime: entry.target.value });
                  }}
                />
              )}
            </div>
            {form.allDay ? null : (
              <div className="flex flex-col gap-1">
                <label className="flex flex-wrap items-center gap-2">
                  <span className="text-muted">{t.eventZone}</span>
                  <select
                    className={field}
                    value={form.timeZone || zone}
                    onChange={(entry) => {
                      patch({ timeZone: entry.target.value });
                    }}
                  >
                    {[...new Set([form.timeZone || zone, ...zones])].map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </select>
                </label>
                {inScreenZone ? (
                  <p className="text-muted">
                    {t.eventInYourZone
                      .replace(
                        '{time}',
                        `${dayLabel(inScreenZone.slice(0, 10), locale, 'short')}, ${clockLabel(inScreenZone, locale)}`,
                      )
                      .replace('{zone}', zone)}
                  </p>
                ) : null}
              </div>
            )}
            <RecurrenceEditor
              t={t}
              start={times.start}
              value={form.rule}
              weekdayName={weekdayName}
              onChange={(rule) => {
                patch({ rule });
              }}
            />
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.eventLocation}</span>
              <input
                className={field}
                value={form.location}
                onChange={(entry) => {
                  patch({ location: entry.target.value });
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.eventVideoLink}</span>
              <input
                type="url"
                className={field}
                placeholder="https://"
                value={form.link}
                onChange={(entry) => {
                  patch({ link: entry.target.value });
                }}
              />
            </label>
            <ParticipantsField
              t={t}
              participants={form.participants}
              suggest={props.suggest}
              resources={props.resources}
              readOnly={locked}
              onAdd={(person) => {
                setForm((current) => addParticipant(current, person));
              }}
              onRemove={(key) => {
                setForm((current) => removeParticipant(current, key));
              }}
            />
            {Object.keys(form.participants).filter((key) => key !== 'owner').length > 0 ? (
              <p className="text-muted">{t.eventInvitationsNote}</p>
            ) : null}
            <RemindersField
              t={t}
              value={form.reminders}
              onChange={(reminders) => {
                patch({ reminders });
              }}
            />
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-muted">{t.eventShowAs}</span>
                <select
                  className={field}
                  value={form.busy}
                  onChange={(entry) => {
                    patch({ busy: entry.target.value as EventForm['busy'] });
                  }}
                >
                  <option value="busy">{t.eventBusy}</option>
                  <option value="free">{t.eventFree}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-muted">{t.eventPrivacy}</span>
                <select
                  className={field}
                  value={form.privacy}
                  onChange={(entry) => {
                    patch({ privacy: entry.target.value as EventForm['privacy'] });
                  }}
                >
                  <option value="public">{t.eventPublic}</option>
                  <option value="private">{t.eventPrivate}</option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.eventDescription}</span>
              <textarea
                className={`${field} min-h-24`}
                value={form.description}
                onChange={(entry) => {
                  patch({ description: entry.target.value });
                }}
              />
            </label>
          </fieldset>
        ) : (
          <SchedulingAssistant
            t={t}
            locale={locale}
            zone={eventZone}
            day={form.startDate}
            minutes={Math.max(
              15,
              Math.round(
                (zonedToInstant(`${form.endDate}T${form.endTime}:00`, eventZone).getTime() -
                  zonedToInstant(times.start, eventZone).getTime()) /
                  60_000,
              ) || 60,
            )}
            participants={{ ...form.participants }}
            own={props.own}
            busyOf={props.busyOf}
            onPick={(startLocal) => {
              const minutes = Math.round(
                (zonedToInstant(`${form.endDate}T${form.endTime}:00`, eventZone).getTime() -
                  zonedToInstant(times.start, eventZone).getTime()) /
                  60_000,
              );
              const end = new Date(
                Date.parse(`${startLocal}Z`) + Math.max(minutes, 15) * 60_000,
              ).toISOString();
              patch({
                startDate: startLocal.slice(0, 10),
                startTime: startLocal.slice(11, 16),
                endDate: end.slice(0, 10),
                endTime: end.slice(11, 16),
              });
              setTab('details');
            }}
          />
        )}
        {problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-between gap-2">
          {event && !props.readOnly ? (
            <button
              type="button"
              disabled={busy}
              className="rounded-lg px-4 py-2 text-danger hover:bg-hover"
              onClick={() => {
                if (series) setAsking('delete');
                else void run(() => props.onDelete(null));
              }}
            >
              {t.delete}
            </button>
          ) : (
            <span />
          )}
          <span className="flex gap-2">
            <button type="button" className="rounded-lg px-4 py-2 hover:bg-hover" onClick={props.onClose}>
              {t.cancel}
            </button>
            {locked ? null : (
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
              >
                {t.save}
              </button>
            )}
          </span>
        </div>
      </form>
      {asking ? (
        <SeriesScopeDialog
          t={t}
          action={asking}
          first={first}
          onClose={() => {
            setAsking(null);
          }}
          onChoose={(scope) => {
            const action = asking;
            setAsking(null);
            if (action === 'edit') submit(scope);
            else void run(() => props.onDelete(scope));
          }}
        />
      ) : null}
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
