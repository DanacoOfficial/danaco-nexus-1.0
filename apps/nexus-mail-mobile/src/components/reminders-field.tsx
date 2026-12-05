// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/reminders-field.tsx
// Responsibility:   Implements reminders-field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Text, View } from 'react-native';
import { Button, type NativeTheme, Select, useStyles } from '@nexus-mail/design-system/native-ui';
import { REMINDER_CHOICES, reminderText } from '@nexus-mail/client-core';
import { useUi } from '../runtime/ui-context';

export interface RemindersFieldProps {
  /** Minutes before the start, one entry per reminder. */
  value: readonly number[];
  onChange: (minutes: number[]) => void;
}

function createStyles(theme: NativeTheme) {
  return {
    box: { gap: theme.space[2] },
    legend: {
      color: theme.color.text,
      fontFamily: theme.fontFamily,
      fontSize: theme.fontSize.sm,
      fontWeight: theme.fontWeight.semibold,
    },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space[2] },
    text: { color: theme.color.text, fontFamily: theme.fontFamily, fontSize: theme.fontSize.md },
  } as const;
}

/** The reminders of an event or task: the chosen ones with a button to remove each, and a menu to add another. */
export function RemindersField({ value, onChange }: RemindersFieldProps) {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const t = translator.t;
  const label = (minutes: number) => {
    const text = reminderText(minutes);
    return t(text.key, text.params);
  };
  const open = REMINDER_CHOICES.filter((minutes) => !value.includes(minutes));
  return (
    <View style={styles.box}>
      <Text style={styles.legend}>{t('reminders.title')}</Text>
      {value.length === 0 ? <Text style={styles.text}>{t('reminders.none')}</Text> : null}
      {value.map((minutes) => (
        <View key={minutes} style={styles.row}>
          <Text style={styles.text}>{label(minutes)}</Text>
          <Button
            title="×"
            size="sm"
            variant="ghost"
            accessibilityLabel={t('reminders.remove', { label: label(minutes) })}
            onPress={() => {
              onChange(value.filter((entry) => entry !== minutes));
            }}
          />
        </View>
      ))}
      {open.length > 0 ? (
        <Select
          label={t('reminders.add')}
          placeholder={t('reminders.add')}
          value={null}
          closeLabel={t('actions.close')}
          options={open.map((minutes) => ({ value: String(minutes), label: label(minutes) }))}
          onChange={(next) => {
            onChange([...value, Number(next)].sort((a, b) => a - b));
          }}
        />
      ) : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
