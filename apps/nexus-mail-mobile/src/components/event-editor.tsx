// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/event-editor.tsx
// Responsibility:   Implements event-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { Button, Dialog, Input, type NativeTheme, Select, useStyles } from '@nexus-mail/design-system/native-ui';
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
  ownParticipation,
  removeParticipant,
  type SeriesScope,
  suggestMeetingTimes,
  toLocalString,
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
import { useUi } from '../runtime/ui-context';
import { DateTimeField } from './date-time-field';
import { RemindersField } from './reminders-field';
import { RepeatField } from './repeat-field';

export interface EventEditorProps {
  /** Calendars the person may write to. */
  calendars: readonly Calendar[];
  event: CalendarEvent | null;
  occurrence: Occurrence | null;
  defaults: EventDraftDefaults;
  /** Every stored event, to compute the busy periods of the person for the search of a free time. */
  objects: readonly CalendarEvent[];
  zone: string;
  readOnly: boolean;
  ownAddress: string;
  ownName: string;
  people: ContactsController | null;
  principals: PrincipalsApi | null;
  onSave: (input: EventInput, scope: SeriesScope | null, current: EditedEvent) => Promise<void>;
  onDelete: (scope: SeriesScope | null) => Promise<void>;
  onRespond: (key: string, status: 'accepted' | 'declined' | 'tentative', comment: string) => Promise<void>;
  onClose: () => void;
}

function createStyles(theme: NativeTheme) {
  return {
    form: { gap: theme.space[3], padding: theme.space[4] },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.space[3], flexWrap: 'wrap' },
    label: { flex: 1, color: theme.color.text, fontFamily: theme.fontFamily, fontSize: theme.fontSize.md },
    legend: {
      color: theme.color.text,
      fontFamily: theme.fontFamily,
      fontSize: theme.fontSize.sm,
      fontWeight: theme.fontWeight.semibold,
    },
    problem: { color: theme.color.textDanger, fontFamily: theme.fontFamily, fontSize: theme.fontSize.md },
    footer: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] },
  } as const;
}

const draftDate = (date: string, time: string, allDay: boolean) =>
  new Date(`${date}T${allDay ? '09:00' : time || '09:00'}:00`);

/** The window of an event: everything the webmail's window has, in one scrolling column. */
export function EventEditor(props: EventEditorProps) {
  const { event, occurrence, zone } = props;
  const styles = useStyles(createStyles);
  const { translator } = useUi();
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
  const own = event ? ownParticipation(event, props.ownAddress) : null;
  const inSeries = Boolean(event?.recurrenceRule && occurrence && occurrence.recurrenceId !== null);
  const close = t('actions.close');
  const change = (patch: Partial<EventDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setProblem(null);
  };
  const minutesOf = () =>
    Math.max(
      15,
      Math.round(
        (Date.parse(`${draft.endDate}T${draft.endTime}:00Z`) - Date.parse(`${draft.startDate}T${draft.startTime}:00Z`)) / 60_000,
      ) || 60,
    );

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
        t(found === 'title' ? 'calendar.titleRequired' : found === 'end' ? 'calendar.invalidRange' : 'calendar.untilBeforeStart'),
      );
      return;
    }
    void run(() =>
      props.onSave(eventFromDraft(draft, event, { address: props.ownAddress, name: props.ownName }), inSeries ? scope : null, {
        event,
        occurrence,
      }),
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

  const addGuest = (person: { name: string; email: string; kind?: 'resource' | 'location' | 'individual' }) => {
    setDraft((current) => addParticipant(current, person));
    setTyped('');
    setSuggestions([]);
  };

  const findTime = async () => {
    setTimes(null);
    try {
      setTimes(
        await suggestMeetingTimes({
          participants: draft.participants,
          day: draft.startDate,
          minutes: minutesOf(),
          zone: draft.timeZone || zone,
          own: (from: Date, to: Date): Period[] =>
            busyFromOccurrences(expandEvents(props.objects, from, to, zone), [props.ownAddress]),
          busyOf: async (address, from, to) => {
            const person = await props.principals?.byEmail(address).catch(() => null);
            if (!person || !props.principals) return null;
            return busyFromServer(await props.principals.availability(person.id, from.toISOString(), to.toISOString()));
          },
        }),
      );
    } catch {
      setProblem(t('calendar.findTimeFailed'));
    }
  };

  const guestRows = Object.entries(draft.participants).filter(([key]) => key !== 'owner');
  const zones = [...new Set([draft.timeZone || zone, zone, ...timeZoneChoices()])];
  const locked = props.readOnly;

  return (
    <Dialog
      visible
      onClose={props.onClose}
      title={event ? draft.title || t('calendar.untitled') : t('calendar.newEvent')}
      closeLabel={close}
      dismissOnBackdrop={false}
      footer={
        <View style={styles.footer}>
          {event && !locked ? (
            <Button
              title={t('calendar.deleteEvent')}
              variant="danger"
              disabled={busy}
              onPress={() => {
                void run(() => props.onDelete(inSeries ? scope : null));
              }}
            />
          ) : null}
          <Button title={t('actions.cancel')} onPress={props.onClose} />
          {locked ? null : <Button title={t('actions.save')} variant="primary" loading={busy} onPress={save} />}
        </View>
      }
    >
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        {own ? (
          <View style={styles.row} accessibilityRole="toolbar">
            <Input label={t('calendar.respondComment')} value={comment} onChangeText={setComment} />
            {(['accepted', 'tentative', 'declined'] as const).map((status) => (
              <Button
                key={status}
                size="sm"
                variant={status === 'accepted' ? 'primary' : 'secondary'}
                disabled={busy}
                title={t(status === 'accepted' ? 'calendar.accept' : status === 'tentative' ? 'calendar.tentative' : 'calendar.decline')}
                onPress={() => {
                  void run(() => props.onRespond(own.id, status, comment));
                }}
              />
            ))}
          </View>
        ) : null}
        <Input
          label={t('calendar.eventTitle')}
          value={draft.title}
          editable={!locked}
          onChangeText={(title) => {
            change({ title });
          }}
        />
        {props.calendars.length > 1 ? (
          <Select
            label={t('calendar.calendar')}
            value={draft.calendarId}
            closeLabel={close}
            options={props.calendars.map((calendar) => ({ value: calendar.id, label: calendar.name }))}
            onChange={(calendarId) => {
              change({ calendarId });
            }}
          />
        ) : null}
        <View style={styles.row}>
          <Switch
            value={draft.allDay}
            disabled={locked}
            onValueChange={(allDay) => {
              change({ allDay });
            }}
          />
          <Text style={styles.label}>{t('calendar.allDay')}</Text>
        </View>
        <DateTimeField
          label={t('calendar.start')}
          value={draftDate(draft.startDate, draft.startTime, draft.allDay)}
          dateOnly={draft.allDay}
          onChange={(picked) => {
            const local = toLocalString(picked);
            change({ startDate: local.slice(0, 10), startTime: local.slice(11, 16) });
          }}
        />
        <DateTimeField
          label={t('calendar.end')}
          value={draftDate(draft.endDate, draft.endTime, draft.allDay)}
          dateOnly={draft.allDay}
          onChange={(picked) => {
            const local = toLocalString(picked);
            change({ endDate: local.slice(0, 10), endTime: local.slice(11, 16) });
          }}
        />
        {draft.allDay ? null : (
          <Select
            label={t('calendar.timeZone')}
            value={draft.timeZone || zone}
            closeLabel={close}
            options={zones.map((entry) => ({ value: entry, label: entry }))}
            onChange={(timeZone) => {
              change({ timeZone });
            }}
          />
        )}
        {locked ? null : (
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
          editable={!locked}
          onChangeText={(location) => {
            change({ location });
          }}
        />
        <Input
          label={t('calendar.link')}
          value={draft.link}
          editable={!locked}
          autoCapitalize="none"
          keyboardType="url"
          onChangeText={(link) => {
            change({ link });
          }}
        />
        <Input
          label={t('calendar.description')}
          value={draft.description}
          editable={!locked}
          multiline
          onChangeText={(description) => {
            change({ description });
          }}
        />
        <Select
          label={t('calendar.showAs')}
          value={draft.busy}
          closeLabel={close}
          options={[
            { value: 'busy', label: t('calendar.showBusy') },
            { value: 'free', label: t('calendar.showFree') },
          ]}
          onChange={(value) => {
            change({ busy: value as 'busy' | 'free' });
          }}
        />
        <Select
          label={t('calendar.privacy')}
          value={draft.privacy}
          closeLabel={close}
          options={[
            { value: 'public', label: t('calendar.privacyPublic') },
            { value: 'private', label: t('calendar.privacyPrivate') },
          ]}
          onChange={(value) => {
            change({ privacy: value as 'public' | 'private' });
          }}
        />
        {locked ? null : (
          <RemindersField
            value={draft.reminders}
            onChange={(reminders) => {
              change({ reminders });
            }}
          />
        )}
        {locked ? null : (
          <View style={{ gap: 8 }}>
            <Text style={styles.legend}>{t('calendar.guests')}</Text>
            {guestRows.map(([key, participant]) => (
              <View key={key} style={styles.row}>
                <Text style={styles.label}>{participant.name ?? participant.calendarAddress.replace(/^mailto:/i, '')}</Text>
                <Button
                  title="×"
                  size="sm"
                  variant="ghost"
                  accessibilityLabel={t('calendar.removeGuest', { name: participant.name ?? participant.calendarAddress })}
                  onPress={() => {
                    setDraft((current) => removeParticipant(current, key));
                  }}
                />
              </View>
            ))}
            <Input
              label={t('calendar.guestAddress')}
              value={typed}
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={search}
            />
            {suggestions.map((entry) => (
              <Button
                key={entry.email}
                size="sm"
                variant="ghost"
                title={entry.name ? `${entry.name} <${entry.email}>` : entry.email}
                onPress={() => {
                  addGuest(entry);
                }}
              />
            ))}
            <Button
              title={t('calendar.addGuest')}
              size="sm"
              disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed.trim())}
              onPress={() => {
                addGuest({ name: '', email: typed.trim() });
              }}
            />
            {props.principals ? (
              <>
                <Button
                  title={t('calendar.rooms')}
                  size="sm"
                  onPress={() => {
                    void props.principals?.resources().then(
                      (found) => {
                        setRooms(found.map((entry) => ({ id: entry.id, name: entry.name, email: entry.email })));
                      },
                      () => {
                        setRooms([]);
                      },
                    );
                  }}
                />
                {rooms ? (
                  <Select
                    label={t('calendar.rooms')}
                    placeholder={t('calendar.addRoom')}
                    value={null}
                    closeLabel={close}
                    options={rooms.map((room) => ({ value: room.email, label: room.name }))}
                    onChange={(value) => {
                      const room = rooms.find((candidate) => candidate.email === value);
                      if (room) addGuest({ name: room.name, email: room.email, kind: 'resource' });
                    }}
                  />
                ) : null}
              </>
            ) : null}
            {guestRows.length > 0 ? (
              <>
                <Button title={t('calendar.findTime')} size="sm" onPress={() => void findTime()} />
                {times ? (
                  <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
                    {times.slots.length === 0 ? <Text style={styles.label}>{t('calendar.noFreeTimes')}</Text> : null}
                    {times.slots.map((slot) => (
                      <Button
                        key={slot}
                        size="sm"
                        variant="ghost"
                        title={translator.formatDate(slot, 'dateTime')}
                        onPress={() => {
                          // The times are wall-clock values of the event's zone, so the arithmetic stays in UTC form.
                          const end = new Date(Date.parse(`${slot}Z`) + minutesOf() * 60_000).toISOString().slice(0, 16);
                          change({
                            startDate: slot.slice(0, 10),
                            startTime: slot.slice(11, 16),
                            endDate: end.slice(0, 10),
                            endTime: end.slice(11, 16),
                          });
                        }}
                      />
                    ))}
                    {times.unknown.length > 0 ? (
                      <Text style={styles.label}>{t('calendar.unknownBusy', { names: times.unknown.join(', ') })}</Text>
                    ) : null}
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        )}
        {inSeries && !locked ? (
          <Select
            label={t('calendar.scope')}
            value={scope}
            closeLabel={close}
            options={[
              { value: 'this', label: t('calendar.scopeThis') },
              { value: 'following', label: t('calendar.scopeFollowing') },
              { value: 'all', label: t('calendar.scopeAll') },
            ]}
            onChange={(value) => {
              setScope(value as SeriesScope);
            }}
          />
        ) : null}
        {problem ? (
          <Text style={styles.problem} accessibilityRole="alert">
            {problem}
          </Text>
        ) : null}
      </ScrollView>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
