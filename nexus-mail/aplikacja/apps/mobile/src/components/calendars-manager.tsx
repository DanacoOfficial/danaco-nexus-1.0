import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import {
  Button,
  Dialog,
  Input,
  type NativeTheme,
  Select,
  Sheet,
  useStyles,
} from '@nexus-mail/design-system/native-ui';
import type { CalendarController } from '@nexus-mail/client-core';
import {
  accessOf,
  CALENDAR_ACCESS,
  type Calendar,
  type CalendarAccess,
  type DirectoryEntry,
  type PrincipalsApi,
} from '@nexus-mail/jmap-client';
import { useUi } from '../runtime/ui-context';

export interface CalendarsManagerProps {
  visible: boolean;
  planner: CalendarController;
  calendars: readonly Calendar[];
  principals: PrincipalsApi | null;
  onClose: () => void;
  onProblem: (error: unknown) => void;
}

const ACCESS: readonly CalendarAccess[] = ['free-busy', 'read', 'write'];

function createStyles(theme: NativeTheme) {
  return {
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.space[2], flexWrap: 'wrap', paddingVertical: theme.space[1] },
    name: { flex: 1, color: theme.color.text, fontFamily: theme.fontFamily, fontSize: theme.fontSize.lg },
    box: { gap: theme.space[3] },
  } as const;
}

/** The calendars of the person: show or hide, create, delete, and share each with other people. */
export function CalendarsManager({ visible, planner, calendars, principals, onClose, onProblem }: CalendarsManagerProps) {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const t = translator.t;
  const [name, setName] = useState('');
  const [sharing, setSharing] = useState<Calendar | null>(null);
  const [deleting, setDeleting] = useState<Calendar | null>(null);
  const [address, setAddress] = useState('');
  const [access, setAccess] = useState<CalendarAccess>('read');
  const [people, setPeople] = useState<Record<string, DirectoryEntry>>({});
  const shared = Object.entries(sharing?.shareWith ?? {});
  const sharedKey = shared.map(([id]) => id).join('|');

  useEffect(() => {
    const ids = sharedKey === '' ? [] : sharedKey.split('|');
    if (!principals || ids.length === 0) return;
    void principals.byIds(ids).then(
      (entries) => {
        setPeople(Object.fromEntries(entries.map((entry) => [entry.id, entry])));
      },
      () => undefined,
    );
  }, [principals, sharedKey]);

  const run = (work: () => Promise<unknown>) => {
    void work().catch(onProblem);
  };

  const share = async () => {
    const person = await principals?.byEmail(address.trim());
    if (!person || !sharing) throw new Error('unknown person');
    await planner.shareCalendar(sharing.id, person.id, CALENDAR_ACCESS[access]);
    setAddress('');
  };

  return (
    <>
      <Sheet visible={visible && sharing === null && deleting === null} onClose={onClose} title={t('calendar.calendars')} closeLabel={t('actions.close')}>
        {calendars.map((calendar) => (
          <View key={calendar.id} style={styles.row}>
            <Switch
              value={calendar.isVisible !== false}
              onValueChange={(visibleNow) => {
                run(() => planner.updateCalendar(calendar.id, { isVisible: visibleNow }));
              }}
            />
            <Text style={styles.name}>{calendar.name}</Text>
            <Button
              title={t('calendar.share')}
              size="sm"
              onPress={() => {
                setSharing(calendar);
              }}
            />
            {calendar.isDefault ? null : (
              <Button
                title={t('actions.delete')}
                size="sm"
                variant="danger"
                onPress={() => {
                  setDeleting(calendar);
                }}
              />
            )}
          </View>
        ))}
        <Input label={t('calendar.calendarName')} value={name} onChangeText={setName} />
        <Button
          title={t('calendar.newCalendar')}
          variant="primary"
          disabled={name.trim() === ''}
          onPress={() => {
            run(() => planner.createCalendar(name.trim(), 'blue'));
            setName('');
          }}
        />
      </Sheet>
      <Dialog
        visible={sharing !== null}
        onClose={() => {
          setSharing(null);
        }}
        title={t('calendar.shareTitle', { name: sharing?.name ?? '' })}
        closeLabel={t('actions.close')}
      >
        <View style={styles.box}>
          {shared.map(([id, rights]) => (
            <View key={id} style={styles.row}>
              <Text style={styles.name}>{`${people[id]?.name ?? id} — ${t(`calendar.access.${accessOf(rights)}`)}`}</Text>
              <Button
                title={t('calendar.unshare')}
                size="sm"
                onPress={() => {
                  if (sharing) run(() => planner.shareCalendar(sharing.id, id, null));
                }}
              />
            </View>
          ))}
          {principals ? (
            <>
              <Input
                label={t('calendar.guestAddress')}
                value={address}
                autoCapitalize="none"
                keyboardType="email-address"
                onChangeText={setAddress}
              />
              <Select
                label={t('calendar.shareAccess')}
                value={access}
                closeLabel={t('actions.close')}
                options={ACCESS.map((entry) => ({ value: entry, label: t(`calendar.access.${entry}`) }))}
                onChange={(value) => {
                  setAccess(value as CalendarAccess);
                }}
              />
              <Button title={t('calendar.share')} variant="primary" disabled={address.trim() === ''} onPress={() => { run(share); }} />
            </>
          ) : null}
        </View>
      </Dialog>
      <Dialog
        visible={deleting !== null}
        onClose={() => {
          setDeleting(null);
        }}
        title={t('calendar.deleteCalendarTitle', { name: deleting?.name ?? '' })}
        closeLabel={t('actions.close')}
        footer={
          <View style={styles.row}>
            <Button
              title={t('actions.cancel')}
              onPress={() => {
                setDeleting(null);
              }}
            />
            <Button
              title={t('calendar.deleteCalendar')}
              variant="danger"
              onPress={() => {
                if (deleting) run(() => planner.removeCalendar(deleting.id));
                setDeleting(null);
              }}
            />
          </View>
        }
      >
        <Text style={styles.name}>{t('calendar.deleteCalendarWarning')}</Text>
      </Dialog>
    </>
  );
}
