// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/(tabs)/calendar.tsx
// Responsibility:   Implements calendar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import {
  Button,
  CalendarGrid,
  Chip,
  EmptyState,
  type NativeTheme,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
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
import { CalendarsManager } from '../../components/calendars-manager';
import { EventEditor } from '../../components/event-editor';
import { Screen } from '../../components/screen';
import { ConnectionNotice } from '../../components/connection-notice';
import { LoadingState } from '../../components/states';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';
import { pickFiles, readFile, saveToCache } from '../../share/files';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    bar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space[2],
      padding: space[3],
    },
    heading: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.lg,
      fontWeight: fontWeight.bold,
      textTransform: 'capitalize',
    },
    modes: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[3] },
    day: { gap: space[2], padding: space[3] },
    dayTitle: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.semibold,
    },
    time: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  } as const;
}

type Mode = 'day' | 'week' | 'month' | 'agenda';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const AGENDA_DAYS = 14;
const localDay = (date: Date) => date.toLocaleDateString('sv-SE');

/** Start and end of what a view shows, as instants; `date` is any day inside it. */
function rangeOf(mode: Mode, date: Date, weekStartsOn: number): { from: Date; to: Date } {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (mode === 'day') return { from: day, to: new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1) };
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

export default function CalendarScreen() {
  const { collaboration } = useAccount();
  const { translator } = useUi();
  if (!collaboration.planner) return <EmptyState title={translator.t('errors.moduleUnavailable')} />;
  return <Calendar planner={collaboration.planner} />;
}

interface Editing extends EditedEvent {
  occurrence: Occurrence | null;
  defaults: EventDraftDefaults;
  readOnly: boolean;
}

function Calendar({ planner }: { planner: CalendarController }) {
  const styles = useStyles(createStyles);
  const toast = useToast();
  const { translator } = useUi();
  const t = translator.t;
  const { identities, collaboration, userSettings } = useAccount();
  // The zone, the first day of the week and the first reminder are the person's choices kept in the account.
  const zone = calendarZone(userSettings, DEVICE_ZONE);
  const weekStartsOn = userSettings.weekStartsOn;
  const ownAddress = identities[0]?.email ?? '';
  const state = useObservable(planner);
  // Calendars that are lists of tasks (marked in the account, as in the webmail) are not shown in the calendar.
  const calendars = useMemo(
    () => eventCalendars(state.calendars, userSettings.taskLists),
    [state.calendars, userSettings.taskLists],
  );
  const today = useMemo(() => new Date(), []);
  const [mode, setMode] = useState<Mode>('month');
  const [date, setDate] = useState(today);
  const [selected, setSelected] = useState(today);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [managing, setManaging] = useState(false);

  const range = useMemo(() => rangeOf(mode, date, weekStartsOn), [mode, date, weekStartsOn]);
  const hidden = useMemo(
    () => new Set(calendars.filter((calendar) => calendar.isVisible === false).map((calendar) => calendar.id)),
    [calendars],
  );
  const visibleObjects = useMemo(
    () =>
      state.objects.filter(
        (object) =>
          object['@type'] !== 'Task' &&
          (Object.keys(object.calendarIds).length === 0 || Object.keys(object.calendarIds).some((id) => !hidden.has(id))),
      ),
    [state.objects, hidden],
  );
  const feedEvents = useMemo(
    () => state.feeds.filter((feed) => !state.hiddenFeeds.includes(feed.id)).flatMap((feed) => feed.events),
    [state.feeds, state.hiddenFeeds],
  );

  // Series are expanded here, on the copy held on the phone, so the views work without a connection.
  const shown = useMemo(
    () => expandEvents([...visibleObjects, ...feedEvents], range.from, range.to, zone),
    [visibleObjects, feedEvents, range, zone],
  );
  const gridEvents = shown.map((occurrence) => ({
    id: occurrence.key,
    title: occurrence.event.title || t('calendar.untitled'),
    start: occurrence.start,
    end: occurrence.end,
    allDay: occurrence.allDay,
  }));
  const onDay = (day: string) =>
    shown.filter((occurrence) => occurrence.localStart.slice(0, 10) <= day && occurrence.localEnd.slice(0, 10) >= day);

  const fail = (error: unknown) => {
    const human = describeError(error);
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

  const open = (key: string) => {
    const occurrence = shown.find((entry) => entry.key === key);
    if (!occurrence) return;
    const master = state.objects.find((object) => object.id === occurrence.eventId);
    // Calendars from the web cannot be changed.
    if (!master) {
      setEditing({ event: occurrence.event, occurrence, defaults: defaultsAt(occurrence.localStart.slice(0, 10)), readOnly: true });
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
    const days = mode === 'day' ? 1 : mode === 'week' ? 7 : mode === 'agenda' ? AGENDA_DAYS : 0;
    setDate(
      days === 0
        ? new Date(date.getFullYear(), date.getMonth() + direction, 1)
        : new Date(`${addDaysLocal(`${localDay(date)}T00:00:00`, days * direction).slice(0, 10)}T12:00:00`),
    );
  };

  const importFile = async () => {
    if (!defaultCalendar) return;
    try {
      const [file] = await pickFiles();
      if (!file) return;
      const text = new TextDecoder().decode(await readFile(file.path));
      const count = await planner.importIcs(text, defaultCalendar.id, zone);
      toast.show({ title: t('calendar.imported', { count }), tone: 'success' });
    } catch (error) {
      fail(error);
    }
  };

  const exportFile = async () => {
    try {
      const uri = saveToCache('kalendarz.ics', new TextEncoder().encode(planner.exportIcs([], t('calendar.title'))));
      await Sharing.shareAsync(uri, { mimeType: 'text/calendar', dialogTitle: t('calendar.export') });
    } catch (error) {
      fail(error);
    }
  };

  const days = Array.from({ length: mode === 'agenda' ? AGENDA_DAYS : 1 }, (_, index) =>
    addDaysLocal(`${localDay(mode === 'day' || mode === 'agenda' ? date : selected)}T00:00:00`, index).slice(0, 10),
  );
  const modes: { id: Mode; label: string }[] = [
    { id: 'day', label: t('calendar.day') },
    { id: 'week', label: t('calendar.week') },
    { id: 'month', label: t('calendar.month') },
    { id: 'agenda', label: t('calendar.agenda') },
  ];
  const item = (occurrence: Occurrence) => (
    <Button
      key={occurrence.key}
      variant="ghost"
      title={`${occurrence.allDay ? t('calendar.allDay') : translator.formatDate(occurrence.start, 'time')}  ${occurrence.event.title || t('calendar.untitled')}`}
      onPress={() => {
        open(occurrence.key);
      }}
    />
  );

  return (
    <Screen>
      <ConnectionNotice />
      <View style={styles.bar}>
        <Text style={styles.heading} accessibilityRole="header">
          {translator.formatDate(date, mode === 'month' ? 'monthYear' : 'dateLong')}
        </Text>
        <View style={styles.row}>
          <Button title={t('calendar.previous')} size="sm" onPress={() => { move(-1); }} />
          <Button
            title={t('calendar.today')}
            size="sm"
            onPress={() => {
              setDate(today);
              setSelected(today);
            }}
          />
          <Button title={t('calendar.next')} size="sm" onPress={() => { move(1); }} />
        </View>
        <Button
          title={t('calendar.newEvent')}
          variant="primary"
          size="sm"
          disabled={!defaultCalendar}
          onPress={() => {
            setEditing({ event: null, occurrence: null, defaults: defaultsAt(localDay(selected)), readOnly: false });
          }}
        />
      </View>
      <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={styles.modes}>
        {modes.map((entry) => (
          <Chip
            key={entry.id}
            title={entry.label}
            selected={mode === entry.id}
            onPress={() => {
              setMode(entry.id);
            }}
          />
        ))}
        <Button title={t('calendar.calendars')} size="sm" onPress={() => { setManaging(true); }} />
        <Button title={t('calendar.import')} size="sm" disabled={!defaultCalendar} onPress={() => void importFile()} />
        <Button title={t('calendar.export')} size="sm" onPress={() => void exportFile()} />
      </ScrollView>
      {!state.loaded ? <LoadingState /> : null}
      {state.pending > 0 ? <Text style={styles.time}>{t('offline.pending', { count: state.pending })}</Text> : null}
      {state.loaded ? (
        <ScrollView>
          {mode === 'month' || mode === 'week' ? (
            <>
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
                  events: (count) => t('calendar.eventCount', { count }),
                }}
                onSelectDate={setSelected}
              />
              <View style={styles.day}>
                <Text style={styles.dayTitle}>{translator.formatDate(selected, 'dateLong')}</Text>
                {onDay(localDay(selected)).length === 0 ? (
                  <EmptyState title={t('calendar.noEvents')} />
                ) : (
                  onDay(localDay(selected)).map(item)
                )}
              </View>
            </>
          ) : (
            <View style={styles.day}>
              {days.map((day) =>
                onDay(day).length === 0 && mode === 'agenda' ? null : (
                  <View key={day} style={styles.day}>
                    <Text style={styles.dayTitle}>{translator.formatDate(`${day}T12:00:00`, 'dateLong')}</Text>
                    {onDay(day).length === 0 ? <EmptyState title={t('calendar.noEvents')} /> : onDay(day).map(item)}
                  </View>
                ),
              )}
              {mode === 'agenda' && shown.length === 0 ? <EmptyState title={t('calendar.noEvents')} /> : null}
            </View>
          )}
        </ScrollView>
      ) : null}
      {editing ? (
        <EventEditor
          calendars={writable}
          event={editing.event}
          occurrence={editing.occurrence}
          defaults={editing.defaults}
          objects={state.objects}
          zone={zone}
          readOnly={editing.readOnly}
          ownAddress={ownAddress}
          ownName={identities[0]?.name ?? ''}
          people={collaboration.people}
          principals={collaboration.principals}
          onSave={(input: EventInput, scope: SeriesScope | null, current: EditedEvent) =>
            saveCalendarEvent(planner, input, scope, current, zone)
          }
          onDelete={async (scope) => {
            const event: CalendarEvent | null = editing.event;
            if (!event) return;
            if (scope && editing.occurrence) await planner.removeOccurrence(event, editing.occurrence, scope, zone);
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
      <CalendarsManager
        visible={managing}
        planner={planner}
        calendars={calendars}
        principals={collaboration.principals}
        onProblem={fail}
        onClose={() => {
          setManaging(false);
        }}
      />
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
