// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/calendar-section.tsx
// Responsibility:   Implements calendar-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { timeZoneChoices } from '@nexus-mail/domain';
import { useMemo } from 'react';
import { REMINDER_CHOICES, reminderLabel } from '../calendar/reminders-field';
import type { SettingsContext } from './context';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

/** Calendar preferences: the zone, the first day of the week and the reminder a new event starts with. */
export function CalendarSection({ t, settings, updateSettings, zone }: SettingsContext) {
  const zones = useMemo(() => timeZoneChoices(), []);
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.calendarZone}</span>
        <select
          className={field}
          value={settings.timeZone}
          onChange={(event) => {
            void updateSettings({ timeZone: event.target.value });
          }}
        >
          <option value="">{t.calendarZoneDevice.replace('{zone}', zone)}</option>
          {zones.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.calendarWeekStart}</span>
        <select
          className={field}
          value={settings.weekStartsOn}
          onChange={(event) => {
            void updateSettings({ weekStartsOn: event.target.value === '0' ? 0 : 1 });
          }}
        >
          <option value="1">{t.calendarWeekMonday}</option>
          <option value="0">{t.calendarWeekSunday}</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.calendarDefaultReminder}</span>
        <select
          className={field}
          value={settings.defaultReminderMinutes ?? ''}
          onChange={(event) => {
            void updateSettings({
              defaultReminderMinutes: event.target.value === '' ? null : Number(event.target.value),
            });
          }}
        >
          <option value="">{t.calendarNoReminder}</option>
          {REMINDER_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {reminderLabel(choice, t)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
