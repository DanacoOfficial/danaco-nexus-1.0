// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/calendars-manager.tsx
// Responsibility:   Implements calendars-manager.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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
import {
  type CalendarController,
  type ClientMessageKey,
  FeedNotReadError,
  subscribeFeed,
  unsubscribeFeed,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { CATEGORY_COLOR_NAMES } from '@nexus-mail/domain';
import {
  accessOf,
  CALENDAR_ACCESS,
  type Calendar,
  type CalendarAccess,
  type DirectoryEntry,
  type PrincipalsApi,
} from '@nexus-mail/jmap-client';
import { useAccount } from '../runtime/account-provider';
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
    hint: { color: theme.color.textSecondary, fontFamily: theme.fontFamily, fontSize: theme.fontSize.sm },
  } as const;
}

/** The calendars of the person: show or hide, rename and colour, create, delete, share each with other people, and subscribe to calendars on the web. */
export function CalendarsManager({ visible, planner, calendars, principals, onClose, onProblem }: CalendarsManagerProps) {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const { userSettings, ownAccount, reloadUserSettings } = useAccount();
  const t = translator.t;
  const planned = useObservable(planner);
  const colors = CATEGORY_COLOR_NAMES.map((value) => ({
    value,
    label: t(`categories.color.${value}` as ClientMessageKey),
  }));
  const [name, setName] = useState('');
  const [newColor, setNewColor] = useState('blue');
  const [editing, setEditing] = useState<{ calendar: Calendar; name: string; color: string } | null>(null);
  const [feedUrl, setFeedUrl] = useState('');
  const [feedName, setFeedName] = useState('');
  const [feedProblem, setFeedProblem] = useState<string | null>(null);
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

  const subscribe = async () => {
    setFeedProblem(null);
    try {
      await subscribeFeed(planner, await ownAccount.settings(), userSettings.calendarFeeds, feedName, feedUrl);
      reloadUserSettings();
      setFeedUrl('');
      setFeedName('');
    } catch (error) {
      if (error instanceof FeedNotReadError) setFeedProblem(t('calendar.subscribeFailed'));
      else onProblem(error);
    }
  };

  const share = async () => {
    const person = await principals?.byEmail(address.trim());
    if (!person || !sharing) throw new Error('unknown person');
    await planner.shareCalendar(sharing.id, person.id, CALENDAR_ACCESS[access]);
    setAddress('');
  };

  return (
    <>
      <Sheet visible={visible && sharing === null && deleting === null && editing === null} onClose={onClose} title={t('calendar.calendars')} closeLabel={t('actions.close')}>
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
              title={t('calendar.edit')}
              size="sm"
              onPress={() => {
                setEditing({ calendar, name: calendar.name, color: calendar.color ?? 'blue' });
              }}
            />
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
        <Select
          label={t('calendar.color')}
          value={newColor}
          closeLabel={t('actions.close')}
          options={colors}
          onChange={setNewColor}
        />
        <Button
          title={t('calendar.newCalendar')}
          variant="primary"
          disabled={name.trim() === ''}
          onPress={() => {
            run(() => planner.createCalendar(name.trim(), newColor));
            setName('');
          }}
        />
        <Text style={styles.name} accessibilityRole="header">
          {t('calendar.webCalendars')}
        </Text>
        {userSettings.calendarFeeds.map((feed) => (
          <View key={feed.id} style={styles.row}>
            <Switch
              value={!planned.hiddenFeeds.includes(feed.id)}
              onValueChange={(shown) => {
                planner.setFeedHidden(feed.id, !shown);
              }}
            />
            <Text style={styles.name}>{feed.name}</Text>
            <Button
              title={t('calendar.unsubscribe')}
              size="sm"
              accessibilityLabel={`${t('calendar.unsubscribe')}: ${feed.name}`}
              onPress={() => {
                run(async () => {
                  await unsubscribeFeed(planner, await ownAccount.settings(), userSettings.calendarFeeds, feed.id);
                  reloadUserSettings();
                });
              }}
            />
          </View>
        ))}
        <Text style={styles.hint}>{t('calendar.subscribeHint')}</Text>
        <Input
          label={t('calendar.feedUrl')}
          value={feedUrl}
          placeholder="https://"
          autoCapitalize="none"
          keyboardType="url"
          onChangeText={setFeedUrl}
        />
        <Input label={t('calendar.calendarName')} value={feedName} onChangeText={setFeedName} />
        {feedProblem ? <Text accessibilityRole="alert">{feedProblem}</Text> : null}
        <Button
          title={t('calendar.subscribe')}
          disabled={feedUrl.trim() === ''}
          onPress={() => {
            void subscribe();
          }}
        />
      </Sheet>
      <Dialog
        visible={editing !== null}
        onClose={() => {
          setEditing(null);
        }}
        title={t('calendar.edit')}
        closeLabel={t('actions.close')}
        footer={
          <View style={styles.row}>
            <Button
              title={t('actions.cancel')}
              onPress={() => {
                setEditing(null);
              }}
            />
            <Button
              title={t('actions.save')}
              variant="primary"
              disabled={editing === null || editing.name.trim() === ''}
              onPress={() => {
                if (editing) {
                  const { calendar, name: changed, color } = editing;
                  run(() => planner.updateCalendar(calendar.id, { name: changed.trim(), color }));
                }
                setEditing(null);
              }}
            />
          </View>
        }
      >
        <View style={styles.box}>
          <Input
            label={t('calendar.calendarName')}
            value={editing?.name ?? ''}
            onChangeText={(value) => {
              setEditing((current) => (current ? { ...current, name: value } : current));
            }}
          />
          <Select
            label={t('calendar.color')}
            value={editing?.color ?? 'blue'}
            closeLabel={t('actions.close')}
            options={colors}
            onChange={(value) => {
              setEditing((current) => (current ? { ...current, color: value } : current));
            }}
          />
        </View>
      </Dialog>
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
