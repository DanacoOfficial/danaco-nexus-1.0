// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/reminders-field/reminders-field.tsx
// Responsibility:   Implements reminders-field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Button, Select } from '@nexus-mail/design-system/web';
import { REMINDER_CHOICES, reminderText } from '@nexus-mail/client-core';
import { useApp } from '../../app-context.js';

export interface RemindersFieldProps {
  /** Minutes before the start, one entry per reminder. */
  value: readonly number[];
  onChange: (minutes: number[]) => void;
}

/** The reminders of an event or task: the chosen ones with a button to remove each, and a menu to add another. */
export function RemindersField({ value, onChange }: RemindersFieldProps) {
  const { translator } = useApp();
  const t = translator.t;
  const label = (minutes: number) => {
    const text = reminderText(minutes);
    return t(text.key, text.params);
  };
  const open = REMINDER_CHOICES.filter((minutes) => !value.includes(minutes));
  return (
    <fieldset>
      <legend>{t('reminders.title')}</legend>
      {value.length === 0 ? <p>{t('reminders.none')}</p> : null}
      <ul>
        {value.map((minutes) => (
          <li key={minutes}>
            {label(minutes)}{' '}
            <Button
              size="sm"
              variant="ghost"
              aria-label={t('reminders.remove', { label: label(minutes) })}
              onClick={() => {
                onChange(value.filter((entry) => entry !== minutes));
              }}
            >
              ×
            </Button>
          </li>
        ))}
      </ul>
      {open.length > 0 ? (
        <Select
          label={t('reminders.add')}
          placeholder={t('reminders.add')}
          value=""
          options={open.map((minutes) => ({ value: String(minutes), label: label(minutes) }))}
          onChange={(event) => {
            if (event.target.value === '') return;
            onChange([...value, Number(event.target.value)].sort((a, b) => a - b));
          }}
        />
      ) : null}
    </fieldset>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
