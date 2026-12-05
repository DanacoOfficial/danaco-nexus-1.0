// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/reminders-field.tsx
// Responsibility:   Implements reminders-field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { MessageKey } from '../../i18n/messages';

export const REMINDER_CHOICES = [0, 5, 10, 15, 30, 60, 120, 1_440, 10_080] as const;
const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

export function reminderLabel(minutes: number, t: Record<MessageKey, string>): string {
  if (minutes === 0) return t.reminderAtStart;
  if (minutes % 10_080 === 0) return t.reminderWeeks.replace('{count}', String(minutes / 10_080));
  if (minutes % 1_440 === 0) return t.reminderDays.replace('{count}', String(minutes / 1_440));
  if (minutes % 60 === 0) return t.reminderHours.replace('{count}', String(minutes / 60));
  return t.reminderMinutes.replace('{count}', String(minutes));
}

export interface RemindersFieldProps {
  t: Record<MessageKey, string>;
  value: readonly number[];
  onChange: (minutes: number[]) => void;
}

/** Reminders before the start: a list that can be extended with the usual lead times. */
export function RemindersField({ t, value, onChange }: RemindersFieldProps) {
  const unused = REMINDER_CHOICES.filter((choice) => !value.includes(choice));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-muted">{t.reminders}</legend>
      <ul className="flex flex-wrap gap-2">
        {value.map((minutes) => (
          <li key={minutes} className="flex items-center gap-1 rounded-full border border-line px-3 py-1">
            {reminderLabel(minutes, t)}
            <button
              type="button"
              aria-label={`${t.remove} ${reminderLabel(minutes, t)}`}
              className="rounded px-1 hover:bg-hover"
              onClick={() => {
                onChange(value.filter((entry) => entry !== minutes));
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      {unused.length > 0 ? (
        <select
          aria-label={t.addReminder}
          className={`${field} self-start`}
          value=""
          onChange={(event) => {
            if (event.target.value !== '')
              onChange([...value, Number(event.target.value)].sort((a, b) => a - b));
          }}
        >
          <option value="">{t.addReminder}</option>
          {unused.map((choice) => (
            <option key={choice} value={choice}>
              {reminderLabel(choice, t)}
            </option>
          ))}
        </select>
      ) : null}
    </fieldset>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
