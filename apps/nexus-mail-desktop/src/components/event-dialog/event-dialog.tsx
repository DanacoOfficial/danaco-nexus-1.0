// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/event-dialog/event-dialog.tsx
// Responsibility:   Implements event-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button, Dialog, Input, Select, Textarea } from '@nexus-mail/design-system/web';
import {
  addParticipant,
  checkEventDraft,
  type ContactsController,
  type EditedEvent,
  emptyEventDraft,
  type EventDraft,
  type EventDraftDefaults,
  eventDraftFromEvent,
  eventFromDraft,
  type SeriesScope,
  suggestMeetingTimes,
  ownParticipation,
  removeParticipant,
} from '@nexus-mail/client-core';
import {
  busyFromOccurrences,
  busyFromServer,
  expandEvents,
  type Occurrence,
  type Period,
  timeZoneChoices,
} from '@nexus-mail/domain';
import type { Calendar, CalendarEvent, EventInput, PrincipalsApi } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';
import { RemindersField } from '../reminders-field/reminders-field.js';
import { RepeatField } from '../repeat-field/repeat-field.js';

export interface EventDialogProps {
  /** Calendars the person may write to. */
  calendars: readonly Calendar[];
  event: CalendarEvent | null;
  occurrence: Occurrence | null;
  defaults: EventDraftDefaults;
  /** Every stored event, to compute the busy periods of the person for the search of a free time. */
  objects: readonly CalendarEvent[];
  zone: string;
  readOnly: boolean;
  people: ContactsController | null;
  principals: PrincipalsApi | null;
  onSave: (input: EventInput, scope: SeriesScope | null, current: EditedEvent) => Promise<void>;
  onDelete: (scope: SeriesScope | null) => Promise<void>;
  onRespond: (key: string, status: 'accepted' | 'declined' | 'tentative', comment: string) => Promise<void>;
  onClose: () => void;
}

/** The window of an event: everything the webmail's window has, in one column. */
export function EventDialog(props: EventDialogProps) {
  const { event, occurrence, zone } = props;
  const { translator, ownAddress, identities } = useApp();
  const t = translator.t;
  const [draft, setDraft] = useState<EventDraft>(() =>
    event ? eventDraftFromEvent(event, occurrence ?? undefined) : emptyEventDraft(props.defaults),
  );
  const [scope, setScope] = useState<SeriesScope>('all');
  const [typed, setTyped] = useState('');
  const [suggestions, setSuggestions] = useState<{ name: string; email: string }[]>([]);
  const [rooms, setRooms] = useState<{ id: string; name: string; email: string }[] | null>(null);
  const [times, setTimes] = useState<{ slots: string[]; unknown: string[] } | null>(null);
  const [comment, setComment] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const own = event ? ownParticipation(event, ownAddress) : null;
  const inSeries = Boolean(event?.recurrenceRule && occurrence && occurrence.recurrenceId !== null);
  const zones = timeZoneChoices();
  const change = (patch: Partial<EventDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setProblem(null);
  };
  const me = { address: ownAddress, name: identities[0]?.name ?? '' };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
      props.onClose();
    } catch {
      setProblem(t('calendar.saveFailed'));
      setBusy(false);
    }
  };

  const save = () => {
    const found = checkEventDraft(draft);
    if (found) {
      setProblem(
        t(
          found === 'title'
            ? 'calendar.titleRequired'
            : found === 'end'
              ? 'calendar.invalidRange'
              : 'calendar.untilBeforeStart',
        ),
      );
      return;
    }
    void run(() =>
      props.onSave(eventFromDraft(draft, event, me), inSeries ? scope : null, { event, occurrence }),
    );
  };

  const search = (text: string) => {
    setTyped(text);
    if (text.trim().length < 2 || !props.people) {
      setSuggestions([]);
      return;
    }
    void props.people.suggest(text.trim(), 6).then(
      (found) => {
        setSuggestions(found.map((entry) => ({ name: entry.name, email: entry.email })));
      },
      () => {
        setSuggestions([]);
      },
    );
  };

  const addGuest = (person: {
    name: string;
    email: string;
    kind?: 'location' | 'resource' | 'individual';
  }) => {
    setDraft((current) => addParticipant(current, person));
    setTyped('');
    setSuggestions([]);
  };

  const findTime = async () => {
    const minutes = Math.max(
      15,
      Math.round(
        (Date.parse(`${draft.endDate}T${draft.endTime}Z`) -
          Date.parse(`${draft.startDate}T${draft.startTime}Z`)) /
          60_000,
      ) || 60,
    );
    setTimes(null);
    try {
      setTimes(
        await suggestMeetingTimes({
          participants: draft.participants,
          day: draft.startDate,
          minutes,
          zone: draft.timeZone || zone,
          own: (from: Date, to: Date): Period[] =>
            busyFromOccurrences(expandEvents(props.objects, from, to, zone), [ownAddress]),
          busyOf: async (address, from, to) => {
            const person = await props.principals?.byEmail(address).catch(() => null);
            if (!person || !props.principals) return null;
            return busyFromServer(
              await props.principals.availability(person.id, from.toISOString(), to.toISOString()),
            );
          },
        }),
      );
    } catch {
      setProblem(t('calendar.findTimeFailed'));
    }
  };

  const guestRows = Object.entries(draft.participants).filter(([key]) => key !== 'owner');

  return (
    <Dialog
      open
      onClose={props.onClose}
      title={event ? draft.title || t('calendar.untitled') : t('calendar.newEvent')}
      closeLabel={t('actions.close')}
      footer={
        <>
          {event && !props.readOnly ? (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                void run(() => props.onDelete(inSeries ? scope : null));
              }}
            >
              {t('calendar.deleteEvent')}
            </Button>
          ) : null}
          <Button onClick={props.onClose}>{t('actions.cancel')}</Button>
          {props.readOnly ? null : (
            <Button variant="primary" loading={busy} onClick={save}>
              {t('actions.save')}
            </Button>
          )}
        </>
      }
    >
      {own ? (
        <div role="group" aria-label={t('calendar.invitation')}>
          <Textarea
            label={t('calendar.respondComment')}
            value={comment}
            rows={2}
            onChange={(entry) => {
              setComment(entry.target.value);
            }}
          />
          {(['accepted', 'tentative', 'declined'] as const).map((status) => (
            <Button
              key={status}
              size="sm"
              variant={status === 'accepted' ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => {
                void run(() => props.onRespond(own.id, status, comment));
              }}
            >
              {t(
                status === 'accepted'
                  ? 'calendar.accept'
                  : status === 'tentative'
                    ? 'calendar.tentative'
                    : 'calendar.decline',
              )}
            </Button>
          ))}
        </div>
      ) : null}
      <Input
        label={t('calendar.eventTitle')}
        value={draft.title}
        autoFocus
        disabled={props.readOnly}
        onChange={(entry) => {
          change({ title: entry.target.value });
        }}
      />
      {props.calendars.length > 1 ? (
        <Select
          label={t('calendar.calendar')}
          value={draft.calendarId}
          disabled={props.readOnly}
          options={props.calendars.map((calendar) => ({ value: calendar.id, label: calendar.name }))}
          onChange={(entry) => {
            change({ calendarId: entry.target.value });
          }}
        />
      ) : null}
      <label>
        <input
          type="checkbox"
          checked={draft.allDay}
          disabled={props.readOnly}
          onChange={(entry) => {
            change({ allDay: entry.target.checked });
          }}
        />{' '}
        {t('calendar.allDay')}
      </label>
      <Input
        label={t('calendar.start')}
        type="date"
        value={draft.startDate}
        disabled={props.readOnly}
        onChange={(entry) => {
          change({ startDate: entry.target.value });
        }}
      />
      {draft.allDay ? null : (
        <Input
          label={t('calendar.startTime')}
          type="time"
          value={draft.startTime}
          disabled={props.readOnly}
          onChange={(entry) => {
            change({ startTime: entry.target.value });
          }}
        />
      )}
      <Input
        label={t('calendar.end')}
        type="date"
        value={draft.endDate}
        disabled={props.readOnly}
        onChange={(entry) => {
          change({ endDate: entry.target.value });
        }}
      />
      {draft.allDay ? null : (
        <Input
          label={t('calendar.endTime')}
          type="time"
          value={draft.endTime}
          disabled={props.readOnly}
          onChange={(entry) => {
            change({ endTime: entry.target.value });
          }}
        />
      )}
      {draft.allDay ? null : (
        <Select
          label={t('calendar.timeZone')}
          value={draft.timeZone || zone}
          disabled={props.readOnly}
          options={[...new Set([draft.timeZone || zone, zone, ...zones])].map((entry) => ({
            value: entry,
            label: entry,
          }))}
          onChange={(entry) => {
            change({ timeZone: entry.target.value });
          }}
        />
      )}
      {props.readOnly ? null : (
        <RepeatField
          start={`${draft.startDate}T${draft.allDay ? '00:00' : draft.startTime}`}
          value={draft.rule}
          onChange={(rule) => {
            change({ rule });
          }}
        />
      )}
      <Input
        label={t('calendar.location')}
        value={draft.location}
        disabled={props.readOnly}
        onChange={(entry) => {
          change({ location: entry.target.value });
        }}
      />
      <Input
        label={t('calendar.link')}
        type="url"
        value={draft.link}
        disabled={props.readOnly}
        onChange={(entry) => {
          change({ link: entry.target.value });
        }}
      />
      <Textarea
        label={t('calendar.description')}
        value={draft.description}
        disabled={props.readOnly}
        onChange={(entry) => {
          change({ description: entry.target.value });
        }}
      />
      <Select
        label={t('calendar.showAs')}
        value={draft.busy}
        disabled={props.readOnly}
        options={[
          { value: 'busy', label: t('calendar.showBusy') },
          { value: 'free', label: t('calendar.showFree') },
        ]}
        onChange={(entry) => {
          change({ busy: entry.target.value as 'busy' | 'free' });
        }}
      />
      <Select
        label={t('calendar.privacy')}
        value={draft.privacy}
        disabled={props.readOnly}
        options={[
          { value: 'public', label: t('calendar.privacyPublic') },
          { value: 'private', label: t('calendar.privacyPrivate') },
        ]}
        onChange={(entry) => {
          change({ privacy: entry.target.value as 'public' | 'private' });
        }}
      />
      {props.readOnly ? null : (
        <RemindersField
          value={draft.reminders}
          onChange={(reminders) => {
            change({ reminders });
          }}
        />
      )}
      {props.readOnly ? null : (
        <fieldset>
          <legend>{t('calendar.guests')}</legend>
          <ul>
            {guestRows.map(([key, participant]) => (
              <li key={key}>
                {participant.name ?? participant.calendarAddress.replace(/^mailto:/i, '')}{' '}
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={t('calendar.removeGuest', {
                    name: participant.name ?? participant.calendarAddress,
                  })}
                  onClick={() => {
                    setDraft((current) => removeParticipant(current, key));
                  }}
                >
                  ×
                </Button>
              </li>
            ))}
          </ul>
          <Input
            label={t('calendar.guestAddress')}
            type="email"
            value={typed}
            onChange={(entry) => {
              search(entry.target.value);
            }}
          />
          {suggestions.map((entry) => (
            <Button
              key={entry.email}
              size="sm"
              variant="ghost"
              onClick={() => {
                addGuest(entry);
              }}
            >
              {entry.name ? `${entry.name} <${entry.email}>` : entry.email}
            </Button>
          ))}
          <Button
            size="sm"
            disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed.trim())}
            onClick={() => {
              addGuest({ name: '', email: typed.trim() });
            }}
          >
            {t('calendar.addGuest')}
          </Button>
          {props.principals ? (
            <>
              <Button
                size="sm"
                onClick={() => {
                  void props.principals?.resources().then(
                    (found) => {
                      setRooms(
                        found.map((entry) => ({ id: entry.id, name: entry.name, email: entry.email })),
                      );
                    },
                    () => {
                      setRooms([]);
                    },
                  );
                }}
              >
                {t('calendar.rooms')}
              </Button>
              {rooms ? (
                <Select
                  label={t('calendar.rooms')}
                  placeholder={t('calendar.addRoom')}
                  value=""
                  options={rooms.map((room) => ({ value: room.email, label: room.name }))}
                  onChange={(entry) => {
                    const room = rooms.find((candidate) => candidate.email === entry.target.value);
                    if (room) addGuest({ name: room.name, email: room.email, kind: 'resource' });
                  }}
                />
              ) : null}
            </>
          ) : null}
          {guestRows.length > 0 ? (
            <>
              <Button size="sm" onClick={() => void findTime()}>
                {t('calendar.findTime')}
              </Button>
              {times ? (
                <div role="status">
                  {times.slots.length === 0 ? (
                    <p>{t('calendar.noFreeTimes')}</p>
                  ) : (
                    times.slots.map((slot) => (
                      <Button
                        key={slot}
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const minutes = Math.max(
                            15,
                            Math.round(
                              (Date.parse(`${draft.endDate}T${draft.endTime}Z`) -
                                Date.parse(`${draft.startDate}T${draft.startTime}Z`)) /
                                60_000,
                            ) || 60,
                          );
                          const end = new Date(Date.parse(`${slot}Z`) + minutes * 60_000)
                            .toISOString()
                            .slice(0, 16);
                          change({
                            startDate: slot.slice(0, 10),
                            startTime: slot.slice(11, 16),
                            endDate: end.slice(0, 10),
                            endTime: end.slice(11, 16),
                          });
                        }}
                      >
                        {translator.formatDate(slot, 'dateTime')}
                      </Button>
                    ))
                  )}
                  {times.unknown.length > 0 ? (
                    <p>{t('calendar.unknownBusy', { names: times.unknown.join(', ') })}</p>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}
        </fieldset>
      )}
      {inSeries && !props.readOnly ? (
        <Select
          label={t('calendar.scope')}
          value={scope}
          options={[
            { value: 'this', label: t('calendar.scopeThis') },
            { value: 'following', label: t('calendar.scopeFollowing') },
            { value: 'all', label: t('calendar.scopeAll') },
          ]}
          onChange={(entry) => {
            setScope(entry.target.value as SeriesScope);
          }}
        />
      ) : null}
      {problem ? <p role="alert">{problem}</p> : null}
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
