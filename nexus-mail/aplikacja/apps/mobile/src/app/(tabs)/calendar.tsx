import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Button,
  CalendarGrid,
  Dialog,
  EmptyState,
  Input,
  type NativeTheme,
  Select,
  useStyles,
  useToast,
} from '@nexus-mail/design-system/native-ui';
import {
  describeError,
  type EventForm,
  eventFromForm,
  EventFormError,
  eventInterval,
  eventsOnDay,
  formFromEvent,
  monthRange,
  NeedsConnectionError,
  ownParticipation,
  type Repeat,
  toLocalString,
} from '@nexus-mail/client-core';
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { DateTimeField } from '../../components/date-time-field';
import { Screen } from '../../components/screen';
import { FailureState, LoadingState } from '../../components/states';
import { useLoad } from '@nexus-mail/client-core/react';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';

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
    day: { gap: space[2], padding: space[3] },
    dayTitle: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.semibold,
    },
    event: {
      flexDirection: 'row',
      gap: space[3],
      minHeight: theme.control.lg,
      alignItems: 'center',
      padding: space[2],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: theme.radius.md,
      backgroundColor: color.raised,
    },
    time: { minWidth: 72, color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    eventTitle: { flex: 1, color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    form: { gap: space[3] },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    problem: { color: color.textDanger, fontFamily: theme.fontFamily },
  } as const;
}

const utc = (date: Date) => date.toISOString().replace(/\.\d{3}Z$/, 'Z');
const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const parseLocal = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00` : value);
const REPEATS: Repeat[] = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

export default function CalendarScreen() {
  const styles = useStyles(createStyles);
  const toast = useToast();
  const { translator } = useUi();
  const t = translator.t;
  const { account, ownAddress } = useCalendarAccount();
  const today = useMemo(() => new Date(), []);
  const [date, setDate] = useState(today);
  const [selected, setSelected] = useState(today);
  const [editing, setEditing] = useState<{
    id: string | null;
    form: EventForm;
    event: CalendarEvent | null;
  } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const range = monthRange(date, 1);
  const loaded = useLoad(async () => {
    if (!account) throw new NeedsConnectionError();
    const api = await account.calendar();
    const [events, calendars] = await Promise.all([
      api.events(utc(range.from), utc(range.to)),
      api.calendars(),
    ]);
    return { events: events.filter((event) => event['@type'] !== 'Task'), calendars };
  }, [account, utc(range.from)]);

  const shown = useMemo(
    () =>
      loaded.status === 'ready'
        ? loaded.data.events.flatMap((event) => {
            const interval = eventInterval(event);
            return interval ? [{ event, interval }] : [];
          })
        : [],
    [loaded],
  );
  const gridEvents = shown.map(({ event, interval }) => ({
    id: event.id,
    title: event.title || t('calendar.untitled'),
    start: interval.start,
    end: interval.end,
    allDay: interval.allDay,
  }));
  const dayEvents = eventsOnDay(shown, selected);

  const fail = (error: unknown) => {
    const human = describeError(error);
    toast.show({ title: t(human.key, human.params), tone: 'danger' });
  };

  const blank = (): EventForm => {
    const start = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate(), 9);
    return {
      title: '',
      start: toLocalString(start).slice(0, 16),
      end: toLocalString(new Date(start.getTime() + 3_600_000)).slice(0, 16),
      allDay: false,
      location: '',
      description: '',
      guests: [],
      repeat: 'none',
    };
  };

  const save = async () => {
    if (!editing || !account || loaded.status !== 'ready') return;
    const calendar = loaded.data.calendars.find((entry) => entry.isDefault) ?? loaded.data.calendars[0];
    if (!calendar) return;
    try {
      const api = await account.calendar();
      await api.save(
        eventFromForm(editing.form, calendar.id, DEVICE_ZONE),
        editing.id ?? undefined,
        editing.form.guests.length > 0,
      );
      setEditing(null);
      setProblem(null);
      loaded.reload();
    } catch (error) {
      if (error instanceof EventFormError) setProblem(t('calendar.invalidRange'));
      else fail(error);
    }
  };

  const change = (patch: Partial<EventForm>) => {
    setEditing((current) => (current ? { ...current, form: { ...current.form, ...patch } } : current));
  };
  const own = editing?.event ? ownParticipation(editing.event, ownAddress) : null;
  const repeatLabels: Record<Repeat, string> = {
    none: t('calendar.repeatNone'),
    daily: t('calendar.repeatDaily'),
    weekly: t('calendar.repeatWeekly'),
    monthly: t('calendar.repeatMonthly'),
    yearly: t('calendar.repeatYearly'),
  };

  if (!account)
    return (
      <Screen>
        <FailureState error={{ key: 'mail.notCached', retry: false, signIn: false }} />
      </Screen>
    );

  return (
    <Screen>
      <View style={styles.bar}>
        <Text style={styles.heading} accessibilityRole="header">
          {translator.formatDate(date, 'monthYear')}
        </Text>
        <View style={styles.row}>
          <Button
            title={t('calendar.previous')}
            size="sm"
            onPress={() => {
              setDate(new Date(date.getFullYear(), date.getMonth() - 1, 1));
            }}
          />
          <Button
            title={t('calendar.today')}
            size="sm"
            onPress={() => {
              setDate(today);
              setSelected(today);
            }}
          />
          <Button
            title={t('calendar.next')}
            size="sm"
            onPress={() => {
              setDate(new Date(date.getFullYear(), date.getMonth() + 1, 1));
            }}
          />
        </View>
        <Button
          title={t('calendar.newEvent')}
          variant="primary"
          size="sm"
          onPress={() => {
            setEditing({ id: null, form: blank(), event: null });
          }}
        />
      </View>
      {loaded.status === 'loading' ? <LoadingState /> : null}
      {loaded.status === 'failed' ? <FailureState error={loaded.error} onRetry={loaded.reload} /> : null}
      {loaded.status === 'ready' ? (
        <ScrollView>
          <CalendarGrid
            date={date}
            selected={selected}
            today={today}
            events={gridEvents}
            locale={translator.locale}
            weekStartsOn={1}
            labels={{
              grid: translator.formatDate(date, 'monthYear'),
              events: (count) => t('calendar.eventCount', { count }),
            }}
            onSelectDate={setSelected}
          />
          <View style={styles.day}>
            <Text style={styles.dayTitle}>{translator.formatDate(selected, 'dateLong')}</Text>
            {dayEvents.length === 0 ? (
              <EmptyState title={t('calendar.noEvents')} />
            ) : (
              dayEvents.map(({ event, interval }) => (
                <Button
                  key={`${event.id}-${event.recurrenceId ?? ''}`}
                  variant="ghost"
                  title={`${interval.allDay ? t('calendar.allDay') : translator.formatDate(interval.start, 'time')}  ${event.title || t('calendar.untitled')}`}
                  onPress={() => {
                    const form = formFromEvent(event);
                    if (form) setEditing({ id: event.id, form, event });
                  }}
                />
              ))
            )}
          </View>
        </ScrollView>
      ) : null}
      <Dialog
        visible={editing !== null}
        onClose={() => {
          setEditing(null);
          setProblem(null);
        }}
        title={editing?.id ? editing.form.title || t('calendar.untitled') : t('calendar.newEvent')}
        closeLabel={t('actions.close')}
        dismissOnBackdrop={false}
        footer={
          <>
            {editing?.id ? (
              <Button
                title={t('calendar.deleteEvent')}
                variant="danger"
                onPress={() => {
                  void (async () => {
                    try {
                      await (await account.calendar()).remove(editing.id ?? '');
                      setEditing(null);
                      loaded.reload();
                    } catch (error) {
                      fail(error);
                    }
                  })();
                }}
              />
            ) : null}
            <Button title={t('actions.save')} variant="primary" onPress={() => void save()} />
          </>
        }
      >
        {editing ? (
          <ScrollView contentContainerStyle={styles.form}>
            {own ? (
              <View style={styles.row}>
                {(['accepted', 'tentative', 'declined'] as const).map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={status === 'accepted' ? 'primary' : 'secondary'}
                    title={t(
                      status === 'accepted'
                        ? 'calendar.accept'
                        : status === 'tentative'
                          ? 'calendar.tentative'
                          : 'calendar.decline',
                    )}
                    onPress={() => {
                      void (async () => {
                        try {
                          await (await account.calendar()).respond(editing.id ?? '', own.id, status);
                          setEditing(null);
                          loaded.reload();
                        } catch (error) {
                          fail(error);
                        }
                      })();
                    }}
                  />
                ))}
              </View>
            ) : null}
            <Input
              label={t('calendar.eventTitle')}
              value={editing.form.title}
              onChangeText={(title) => {
                change({ title });
              }}
            />
            <DateTimeField
              label={t('calendar.start')}
              value={parseLocal(editing.form.start)}
              dateOnly={editing.form.allDay}
              onChange={(value) => {
                change({ start: toLocalString(value).slice(0, editing.form.allDay ? 10 : 16) });
              }}
            />
            <DateTimeField
              label={t('calendar.end')}
              value={parseLocal(editing.form.end)}
              dateOnly={editing.form.allDay}
              onChange={(value) => {
                change({ end: toLocalString(value).slice(0, editing.form.allDay ? 10 : 16) });
              }}
            />
            <Button
              title={t('calendar.allDay')}
              variant={editing.form.allDay ? 'primary' : 'secondary'}
              size="sm"
              onPress={() => {
                change({
                  allDay: !editing.form.allDay,
                  start: editing.form.start.slice(0, editing.form.allDay ? 16 : 10),
                  end: editing.form.end.slice(0, editing.form.allDay ? 16 : 10),
                });
              }}
            />
            <Input
              label={t('calendar.location')}
              value={editing.form.location}
              onChangeText={(location) => {
                change({ location });
              }}
            />
            <Input
              label={t('calendar.guests')}
              value={editing.form.guests.join(', ')}
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={(text) => {
                change({ guests: text.split(/[,;]/).map((guest) => guest.trim()) });
              }}
            />
            <Select
              label={t('calendar.repeat')}
              value={editing.form.repeat}
              closeLabel={t('actions.close')}
              options={REPEATS.map((value) => ({ value, label: repeatLabels[value] }))}
              onChange={(value) => {
                change({ repeat: value as Repeat });
              }}
            />
            <Input
              label={t('calendar.description')}
              multiline
              value={editing.form.description}
              onChangeText={(description) => {
                change({ description });
              }}
            />
            {problem ? (
              <Text style={styles.problem} accessibilityRole="alert">
                {problem}
              </Text>
            ) : null}
          </ScrollView>
        ) : null}
      </Dialog>
    </Screen>
  );
}

function useCalendarAccount() {
  const { account, identities } = useAccount();
  return { account, ownAddress: identities[0]?.email ?? '' };
}
