// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings-calendar.tsx
// Responsibility:   Implements settings-calendar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useMemo, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { type NativeTheme, Select, useStyles } from '@nexus-mail/design-system/native-ui';
import { REMINDER_CHOICES, reminderText } from '@nexus-mail/client-core';
import { timeZoneChoices } from '@nexus-mail/domain';
import type { UserSettings } from '@nexus-mail/jmap-client';
import { Screen } from '../components/screen';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    body: { gap: space[4], padding: space[4] },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    status: { color: color.text, fontFamily: theme.fontFamily },
  } as const;
}

/** Calendar preferences kept in the account: the zone, the first day of the week, the reminder a new event starts with. */
export default function CalendarSettingsScreen() {
  const styles = useStyles(createStyles);
  const { ownAccount, userSettings, reloadUserSettings } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const zones = useMemo(() => timeZoneChoices(), []);
  const [status, setStatus] = useState<string | null>(null);

  const save = async (change: Partial<UserSettings>) => {
    try {
      await (await ownAccount.settings()).update(change);
      reloadUserSettings();
      setStatus(t('preferences.saved'));
    } catch {
      setStatus(t('preferences.saveFailed'));
    }
  };

  const reminder = (minutes: number) => {
    const text = reminderText(minutes);
    return t(text.key, text.params);
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.hint}>{t('preferences.intro')}</Text>
        <Select
          label={t('preferences.calendarZone')}
          value={userSettings.timeZone}
          closeLabel={t('actions.close')}
          options={[
            { value: '', label: t('preferences.calendarZoneDevice', { zone: DEVICE_ZONE }) },
            ...zones.map((zone) => ({ value: zone, label: zone })),
          ]}
          onChange={(value) => {
            void save({ timeZone: value });
          }}
        />
        <Select
          label={t('preferences.weekStart')}
          value={String(userSettings.weekStartsOn)}
          closeLabel={t('actions.close')}
          options={[
            { value: '1', label: t('preferences.weekMonday') },
            { value: '0', label: t('preferences.weekSunday') },
          ]}
          onChange={(value) => {
            void save({ weekStartsOn: value === '0' ? 0 : 1 });
          }}
        />
        <Select
          label={t('preferences.defaultReminder')}
          value={userSettings.defaultReminderMinutes === null ? '' : String(userSettings.defaultReminderMinutes)}
          closeLabel={t('actions.close')}
          options={[
            { value: '', label: t('preferences.noReminder') },
            ...REMINDER_CHOICES.map((minutes) => ({ value: String(minutes), label: reminder(minutes) })),
          ]}
          onChange={(value) => {
            void save({ defaultReminderMinutes: value === '' ? null : Number(value) });
          }}
        />
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status ?? ''}
        </Text>
      </ScrollView>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
