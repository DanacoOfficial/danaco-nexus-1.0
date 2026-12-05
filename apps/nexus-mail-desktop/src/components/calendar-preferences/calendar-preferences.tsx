// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/calendar-preferences/calendar-preferences.tsx
// Responsibility:   Implements calendar-preferences.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useMemo, useState } from 'react';
import { Select } from '@nexus-mail/design-system/web';
import { REMINDER_CHOICES, reminderText } from '@nexus-mail/client-core';
import { timeZoneChoices } from '@nexus-mail/domain';
import type { UserSettings } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';

const DEVICE_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Calendar preferences kept in the account: the zone, the first day of the week, the reminder a new event starts with. */
export function CalendarPreferences() {
  const { ownAccount, userSettings, reloadUserSettings, translator } = useApp();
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
    <div className="settings-view-group">
      <p className="settings-view-hint">{t('preferences.intro')}</p>
      <Select
        label={t('preferences.calendarZone')}
        value={userSettings.timeZone}
        options={[
          { value: '', label: t('preferences.calendarZoneDevice', { zone: DEVICE_ZONE }) },
          ...zones.map((zone) => ({ value: zone, label: zone })),
        ]}
        onChange={(event) => {
          void save({ timeZone: event.target.value });
        }}
      />
      <Select
        label={t('preferences.weekStart')}
        value={String(userSettings.weekStartsOn)}
        options={[
          { value: '1', label: t('preferences.weekMonday') },
          { value: '0', label: t('preferences.weekSunday') },
        ]}
        onChange={(event) => {
          void save({ weekStartsOn: event.target.value === '0' ? 0 : 1 });
        }}
      />
      <Select
        label={t('preferences.defaultReminder')}
        value={userSettings.defaultReminderMinutes === null ? '' : String(userSettings.defaultReminderMinutes)}
        options={[
          { value: '', label: t('preferences.noReminder') },
          ...REMINDER_CHOICES.map((minutes) => ({ value: String(minutes), label: reminder(minutes) })),
        ]}
        onChange={(event) => {
          void save({ defaultReminderMinutes: event.target.value === '' ? null : Number(event.target.value) });
        }}
      />
      <p className="settings-view-hint" role="status">
        {status}
      </p>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
