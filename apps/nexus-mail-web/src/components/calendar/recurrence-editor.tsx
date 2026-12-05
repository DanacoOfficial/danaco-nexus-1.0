// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/recurrence-editor.tsx
// Responsibility:   Implements recurrence-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { RecurrenceRule, Weekday } from '@nexus-mail/jmap-client';
import { omit, presetRule, type RepeatPreset, repeatPreset, WEEKDAYS, weekdayOf } from '@nexus-mail/domain';
import type { MessageKey } from '../../i18n/messages';

const PRESETS: readonly RepeatPreset[] = [
  'none',
  'daily',
  'weekdays',
  'weekly',
  'monthly',
  'yearly',
  'custom',
];
const ORDER: readonly Weekday[] = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'];
const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;
const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

export interface RecurrenceEditorProps {
  t: Record<MessageKey, string>;
  /** Local start of the event; the choices are relative to its day. */
  start: string;
  value: RecurrenceRule | null;
  onChange: (rule: RecurrenceRule | null) => void;
  weekdayName: (day: Weekday) => string;
}

type Ending = 'never' | 'until' | 'count';

function endingOf(rule: RecurrenceRule): Ending {
  if (rule.count !== undefined) return 'count';
  return rule.until ? 'until' : 'never';
}

/** Which day of the month the start is, in the words of the monthly choice: "day 12" or "second Monday". */
function nthOf(start: string): { nth: number; last: boolean; day: Weekday } {
  const day = Number(start.slice(8, 10));
  const total = new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0)).getUTCDate();
  return { nth: Math.ceil(day / 7), last: day + 7 > total, day: WEEKDAYS[weekdayOf(start)] ?? 'mo' };
}

/** Repeat choice with the common cases in a menu and every other case in the detail form below it. */
export function RecurrenceEditor({ t, start, value, onChange, weekdayName }: RecurrenceEditorProps) {
  const preset = repeatPreset(value, start);
  const rule: RecurrenceRule = value ?? { frequency: 'weekly' };
  const ending = endingOf(rule);
  const own = WEEKDAYS[weekdayOf(start)] ?? 'mo';
  const chosenDays = new Set((rule.byDay ?? []).map((entry) => entry.day));
  const monthlyByWeekday = Boolean(rule.byDay?.length) && rule.frequency === 'monthly';
  const { nth, last, day } = nthOf(start);

  function update(change: Partial<RecurrenceRule>) {
    onChange({ ...rule, ...change });
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-muted">{t.repeat}</legend>
      <select
        aria-label={t.repeat}
        className={field}
        value={preset}
        onChange={(event) => {
          const next = event.target.value as RepeatPreset;
          if (next === 'custom') onChange({ frequency: 'weekly', byDay: [{ day: own }] });
          else onChange(presetRule(next));
        }}
      >
        {PRESETS.map((entry) => (
          <option key={entry} value={entry}>
            {t[`repeat_${entry}` as MessageKey]}
          </option>
        ))}
      </select>
      {value && preset !== 'none' ? (
        <div className="flex flex-col gap-3 rounded-lg border border-line p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span>{t.repeatEvery}</span>
            <input
              type="number"
              min={1}
              max={99}
              aria-label={t.repeatInterval}
              className={`${field} w-20`}
              value={rule.interval ?? 1}
              onChange={(event) => {
                update({ interval: Math.max(1, Number(event.target.value) || 1) });
              }}
            />
            <select
              aria-label={t.repeatUnit}
              className={field}
              value={rule.frequency}
              onChange={(event) => {
                const frequency = event.target.value as RecurrenceRule['frequency'];
                onChange({
                  ...omit(rule, 'byDay', 'byMonthDay'),
                  frequency,
                  ...(frequency === 'weekly' ? { byDay: [{ day: own }] } : {}),
                });
              }}
            >
              {FREQUENCIES.map((entry) => (
                <option key={entry} value={entry}>
                  {t[`repeatUnit_${entry}` as MessageKey]}
                </option>
              ))}
            </select>
          </div>
          {rule.frequency === 'weekly' ? (
            <div role="group" aria-label={t.repeatOn} className="flex flex-wrap gap-1">
              {ORDER.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  aria-pressed={chosenDays.has(entry)}
                  className={`rounded-full border px-3 py-1 ${chosenDays.has(entry) ? 'border-accent bg-accent text-on-accent' : 'border-line'}`}
                  onClick={() => {
                    const days = new Set(chosenDays);
                    if (days.has(entry) && days.size > 1) days.delete(entry);
                    else days.add(entry);
                    update({
                      byDay: ORDER.filter((candidate) => days.has(candidate)).map((candidate) => ({
                        day: candidate,
                      })),
                    });
                  }}
                >
                  {weekdayName(entry)}
                </button>
              ))}
            </div>
          ) : null}
          {rule.frequency === 'monthly' ? (
            <select
              aria-label={t.repeatOn}
              className={field}
              value={monthlyByWeekday ? (rule.byDay?.[0]?.nthOfPeriod === -1 ? 'last' : 'nth') : 'day'}
              onChange={(event) => {
                const mode = event.target.value;
                const rest = omit(rule, 'byDay');
                if (mode === 'day') onChange(rest);
                else onChange({ ...rest, byDay: [{ day, nthOfPeriod: mode === 'last' ? -1 : nth }] });
              }}
            >
              <option value="day">
                {t.repeatMonthDay.replace('{day}', String(Number(start.slice(8, 10))))}
              </option>
              <option value="nth">
                {t.repeatMonthNth.replace('{nth}', String(nth)).replace('{weekday}', weekdayName(day))}
              </option>
              {last ? (
                <option value="last">{t.repeatMonthLast.replace('{weekday}', weekdayName(day))}</option>
              ) : null}
            </select>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t.repeatEnds}
              className={field}
              value={ending}
              onChange={(event) => {
                const next = event.target.value as Ending;
                const rest = omit(rule, 'count', 'until');
                if (next === 'never') onChange(rest);
                else if (next === 'count') onChange({ ...rest, count: 10 });
                else onChange({ ...rest, until: `${start.slice(0, 10)}T23:59:59` });
              }}
            >
              <option value="never">{t.repeatEndsNever}</option>
              <option value="until">{t.repeatEndsOn}</option>
              <option value="count">{t.repeatEndsAfter}</option>
            </select>
            {ending === 'until' ? (
              <input
                type="date"
                aria-label={t.repeatEndsOn}
                className={field}
                value={(rule.until ?? '').slice(0, 10)}
                min={start.slice(0, 10)}
                onChange={(event) => {
                  if (event.target.value) update({ until: `${event.target.value}T23:59:59` });
                }}
              />
            ) : null}
            {ending === 'count' ? (
              <label className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={999}
                  className={`${field} w-24`}
                  value={rule.count ?? 1}
                  onChange={(event) => {
                    update({ count: Math.max(1, Number(event.target.value) || 1) });
                  }}
                />
                {t.repeatTimes}
              </label>
            ) : null}
          </div>
        </div>
      ) : null}
    </fieldset>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
