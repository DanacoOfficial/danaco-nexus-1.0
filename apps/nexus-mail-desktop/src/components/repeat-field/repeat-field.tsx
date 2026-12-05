// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/repeat-field/repeat-field.tsx
// Responsibility:   Implements repeat-field.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Input, Select } from '@nexus-mail/design-system/web';
import { presetRule, type RepeatPreset, repeatPreset } from '@nexus-mail/domain';
import type { RecurrenceRule } from '@nexus-mail/jmap-client';
import { useApp } from '../../app-context.js';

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

/** Repeat menu with the common cases, how often and when it ends; a rule it cannot show is kept as it is. */
export function RepeatField({ start, value, onChange }: RepeatFieldProps) {
  const { translator } = useApp();
  const t = translator.t;
  const preset = repeatPreset(value, start);
  const options = [
    { value: 'none', label: t('calendar.repeatNone') },
    { value: 'daily', label: t('calendar.repeatDaily') },
    { value: 'weekdays', label: t('repeat.weekdays') },
    { value: 'weekly', label: t('calendar.repeatWeekly') },
    { value: 'monthly', label: t('calendar.repeatMonthly') },
    { value: 'yearly', label: t('calendar.repeatYearly') },
    ...(preset === 'custom' ? [{ value: 'custom', label: t('repeat.custom') }] : []),
  ];
  const ending = value ? endingOf(value) : 'never';

  const change = (patch: Partial<RecurrenceRule>) => {
    if (value) onChange({ ...value, ...patch });
  };
  const withoutEnd = (rule: RecurrenceRule): RecurrenceRule => {
    const { count: _count, until: _until, ...rest } = rule;
    return rest;
  };

  return (
    <fieldset>
      <legend>{t('calendar.repeat')}</legend>
      <Select
        label={t('calendar.repeat')}
        options={options}
        value={preset}
        onChange={(event) => {
          const next = event.target.value as RepeatPreset;
          if (next !== 'custom') onChange(presetRule(next));
        }}
      />
      {value ? (
        <>
          <Input
            label={t('repeat.every')}
            type="number"
            min={1}
            value={String(value.interval ?? 1)}
            onChange={(event) => {
              const interval = Math.max(1, Math.floor(Number(event.target.value) || 1));
              const { interval: _previous, ...rest } = value;
              onChange(interval === 1 ? rest : { ...rest, interval });
            }}
          />
          <Select
            label={t('repeat.ends')}
            value={ending}
            options={[
              { value: 'never', label: t('repeat.endsNever') },
              { value: 'until', label: t('repeat.endsUntil') },
              { value: 'count', label: t('repeat.endsCount') },
            ]}
            onChange={(event) => {
              const next = event.target.value as Ending;
              const base = withoutEnd(value);
              if (next === 'never') onChange(base);
              else if (next === 'count') onChange({ ...base, count: 10 });
              else onChange({ ...base, until: `${start.slice(0, 10)}T23:59:59` });
            }}
          />
          {ending === 'until' ? (
            <Input
              label={t('repeat.until')}
              type="date"
              value={(value.until ?? '').slice(0, 10)}
              onChange={(event) => {
                if (event.target.value) change({ until: `${event.target.value}T23:59:59` });
              }}
            />
          ) : null}
          {ending === 'count' ? (
            <Input
              label={t('repeat.count')}
              type="number"
              min={1}
              value={String(value.count ?? 1)}
              onChange={(event) => {
                change({ count: Math.max(1, Math.floor(Number(event.target.value) || 1)) });
              }}
            />
          ) : null}
        </>
      ) : null}
    </fieldset>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
