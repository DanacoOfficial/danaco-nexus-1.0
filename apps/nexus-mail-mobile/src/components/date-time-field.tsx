// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/date-time-field.tsx
// Responsibility:   Implements date-time-field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Platform, Text, View } from 'react-native';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Button, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import { useUi } from '../runtime/ui-context';

export interface DateTimeFieldProps {
  label: string;
  value: Date;
  onChange: (value: Date) => void;
  /** Only the day, for all-day events and due dates. */
  dateOnly?: boolean;
}

function createStyles(theme: NativeTheme) {
  return {
    field: { gap: theme.space[1] },
    label: {
      color: theme.color.text,
      fontFamily: theme.fontFamily,
      fontSize: theme.fontSize.sm,
      fontWeight: theme.fontWeight.semibold,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.space[2] },
  } as const;
}

/** A date (and time) chosen with the picker of the platform; the current value is always shown as text too. */
export function DateTimeField({ label, value, onChange, dateOnly = false }: DateTimeFieldProps) {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const shown = translator.formatDate(value, dateOnly ? 'date' : 'dateTime');

  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      onChange: (event: DateTimePickerEvent, picked?: Date) => {
        if (event.type !== 'set' || !picked) return;
        if (dateOnly) {
          onChange(picked);
          return;
        }
        DateTimePickerAndroid.open({
          value: picked,
          mode: 'time',
          is24Hour: true,
          onChange: (timeEvent: DateTimePickerEvent, time?: Date) => {
            if (timeEvent.type === 'set' && time) onChange(time);
          },
        });
      },
    });
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          accessibilityLabel={label}
          value={value}
          mode={dateOnly ? 'date' : 'datetime'}
          display="compact"
          onChange={(_event, picked) => {
            if (picked) onChange(picked);
          }}
        />
      ) : (
        <View style={styles.row}>
          <Button title={shown} onPress={openAndroid} accessibilityLabel={`${label}: ${shown}`} />
        </View>
      )}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
