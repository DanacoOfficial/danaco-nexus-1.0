// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/repeat-field.tsx
// Responsibility:   Implements repeat-field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Text, View } from 'react-native';
import { Input, type NativeTheme, Select, useStyles } from '@nexus-mail/design-system/native-ui';
import { toLocalString } from '@nexus-mail/client-core';
import { presetRule, type RepeatPreset, repeatPreset } from '@nexus-mail/domain';
import type { RecurrenceRule } from '@nexus-mail/jmap-client';
import { useUi } from '../runtime/ui-context';
import { DateTimeField } from './date-time-field';

export interface RepeatFieldProps {
  /** Local start of the event or task (`YYYY-MM-DDTHH:mm`); the choices are relative to its day. */
  start: string;
  value: RecurrenceRule | null;
  onChange: (rule: RecurrenceRule | null) => void;
}

type Ending = 'never' | 'until' | 'count';

function endingOf(rule: RecurrenceRule): Ending {
  if (rule.count !== undefined) return 'count';
  return rule.until ? 'until' : 'never';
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
  } as const;
}

/** Repeat menu with the common cases, how often and when it ends; a rule it cannot show is kept as it is. */
export function RepeatField({ start, value, onChange }: RepeatFieldProps) {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const t = translator.t;
  const preset = repeatPreset(value, start);
  const ending = value ? endingOf(value) : 'never';
  const close = t('actions.close');
  const options = [
    { value: 'none', label: t('calendar.repeatNone') },
    { value: 'daily', label: t('calendar.repeatDaily') },
    { value: 'weekdays', label: t('repeat.weekdays') },
    { value: 'weekly', label: t('calendar.repeatWeekly') },
    { value: 'monthly', label: t('calendar.repeatMonthly') },
    { value: 'yearly', label: t('calendar.repeatYearly') },
    ...(preset === 'custom' ? [{ value: 'custom', label: t('repeat.custom') }] : []),
  ];
  const withoutEnd = (rule: RecurrenceRule): RecurrenceRule => {
    const { count: _count, until: _until, ...rest } = rule;
    return rest;
  };
  const untilDate = value?.until ? new Date(`${value.until.slice(0, 10)}T12:00:00`) : new Date(`${start.slice(0, 10)}T12:00:00`);

  return (
    <View style={styles.box}>
      <Text style={styles.legend}>{t('calendar.repeat')}</Text>
      <Select
        label={t('calendar.repeat')}
        value={preset}
        options={options}
        closeLabel={close}
        onChange={(next) => {
          if (next !== 'custom') onChange(presetRule(next as Exclude<RepeatPreset, 'custom'>));
        }}
      />
      {value ? (
        <>
          <Input
            label={t('repeat.every')}
            keyboardType="number-pad"
            value={String(value.interval ?? 1)}
            onChangeText={(text) => {
              const interval = Math.max(1, Math.floor(Number(text) || 1));
              const { interval: _previous, ...rest } = value;
              onChange(interval === 1 ? rest : { ...rest, interval });
            }}
          />
          <Select
            label={t('repeat.ends')}
            value={ending}
            closeLabel={close}
            options={[
              { value: 'never', label: t('repeat.endsNever') },
              { value: 'until', label: t('repeat.endsUntil') },
              { value: 'count', label: t('repeat.endsCount') },
            ]}
            onChange={(next) => {
              const base = withoutEnd(value);
              if (next === 'never') onChange(base);
              else if (next === 'count') onChange({ ...base, count: 10 });
              else onChange({ ...base, until: `${start.slice(0, 10)}T23:59:59` });
            }}
          />
          {ending === 'until' ? (
            <DateTimeField
              label={t('repeat.until')}
              value={untilDate}
              dateOnly
              onChange={(picked) => {
                onChange({ ...value, until: `${toLocalString(picked).slice(0, 10)}T23:59:59` });
              }}
            />
          ) : null}
          {ending === 'count' ? (
            <Input
              label={t('repeat.count')}
              keyboardType="number-pad"
              value={String(value.count ?? 1)}
              onChangeText={(text) => {
                onChange({ ...value, count: Math.max(1, Math.floor(Number(text) || 1)) });
              }}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
