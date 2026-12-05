// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/rrule.ts
// Responsibility:   Implements rrule.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { NthWeekday, RecurrenceRule, Weekday } from '@nexus-mail/jmap-client';
import { WEEKDAYS } from './recurrence.js';

const FREQUENCIES: Record<string, RecurrenceRule['frequency']> = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
};

const isWeekday = (value: string): value is Weekday => (WEEKDAYS as readonly string[]).includes(value);

function numbers(value: string): number[] {
  return value
    .split(',')
    .map(Number)
    .filter((entry) => Number.isInteger(entry));
}

function compactDate(local: string): string {
  return local.replace(/[-:]/g, '').replace(/Z$/, '');
}

function isoFromCompact(value: string): string {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value);
  if (!match) return value;
  const date = `${match[1] ?? ''}-${match[2] ?? ''}-${match[3] ?? ''}`;
  return match[4] === undefined
    ? date
    : `${date}T${match[4]}:${match[5] ?? '00'}:${match[6] ?? '00'}${match[7] ?? ''}`;
}

/** The recurrence rule of an RRULE value (`FREQ=WEEKLY;BYDAY=MO,WE`), or null when it is not one this app handles. */
export function parseRrule(text: string): RecurrenceRule | null {
  const parts = new Map<string, string>();
  for (const segment of text.split(';')) {
    const [name, value] = segment.split('=');
    if (name && value !== undefined) parts.set(name.toUpperCase(), value);
  }
  const frequency = FREQUENCIES[parts.get('FREQ')?.toUpperCase() ?? ''];
  if (!frequency) return null;
  const rule: RecurrenceRule = { frequency };
  const interval = Number(parts.get('INTERVAL'));
  if (Number.isInteger(interval) && interval > 1) rule.interval = interval;
  const count = Number(parts.get('COUNT'));
  if (Number.isInteger(count) && count > 0) rule.count = count;
  const until = parts.get('UNTIL');
  if (until) rule.until = isoFromCompact(until);
  const byDay = parts.get('BYDAY');
  if (byDay) {
    const days = byDay.split(',').flatMap((entry): NthWeekday[] => {
      const match = /^([+-]?\d+)?([A-Za-z]{2})$/.exec(entry.trim());
      const day = match?.[2]?.toLowerCase();
      if (!match || !day || !isWeekday(day)) return [];
      return [match[1] ? { day, nthOfPeriod: Number(match[1]) } : { day }];
    });
    if (days.length > 0) rule.byDay = days;
  }
  const byMonthDay = parts.get('BYMONTHDAY');
  if (byMonthDay) rule.byMonthDay = numbers(byMonthDay);
  const byMonth = parts.get('BYMONTH');
  if (byMonth) rule.byMonth = numbers(byMonth).map(String);
  const bySetPos = parts.get('BYSETPOS');
  if (bySetPos) rule.bySetPosition = numbers(bySetPos);
  const weekStart = parts.get('WKST')?.toLowerCase();
  if (weekStart && isWeekday(weekStart)) rule.firstDayOfWeek = weekStart;
  return rule;
}

/** The RRULE value of a recurrence rule. */
export function formatRrule(rule: RecurrenceRule): string {
  const parts = [`FREQ=${rule.frequency.toUpperCase()}`];
  if (rule.interval && rule.interval > 1) parts.push(`INTERVAL=${String(rule.interval)}`);
  if (rule.count !== undefined) parts.push(`COUNT=${String(rule.count)}`);
  if (rule.until) parts.push(`UNTIL=${compactDate(rule.until)}${rule.until.endsWith('Z') ? 'Z' : ''}`);
  if (rule.byDay?.length)
    parts.push(
      `BYDAY=${rule.byDay.map((entry) => `${entry.nthOfPeriod === undefined ? '' : String(entry.nthOfPeriod)}${entry.day.toUpperCase()}`).join(',')}`,
    );
  if (rule.byMonthDay?.length) parts.push(`BYMONTHDAY=${rule.byMonthDay.join(',')}`);
  if (rule.byMonth?.length) parts.push(`BYMONTH=${rule.byMonth.join(',')}`);
  if (rule.bySetPosition?.length) parts.push(`BYSETPOS=${rule.bySetPosition.join(',')}`);
  if (rule.firstDayOfWeek) parts.push(`WKST=${rule.firstDayOfWeek.toUpperCase()}`);
  return parts.join(';');
}

export type RepeatPreset = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly' | 'custom';

/** Which common choice of the repeat menu a rule is, or `custom` when it needs the full editor. */
export function repeatPreset(rule: RecurrenceRule | null | undefined, start: string): RepeatPreset {
  if (!rule) return 'none';
  const plain = !rule.count && !rule.until && !rule.byMonthDay && !rule.byMonth && !rule.bySetPosition;
  if (!plain || (rule.interval ?? 1) !== 1) return 'custom';
  if (rule.frequency === 'daily' && !rule.byDay) return 'daily';
  if (rule.frequency === 'weekly') {
    const days = rule.byDay
      ?.map((entry) => entry.day)
      .sort()
      .join(',');
    if (days === 'fr,mo,th,tu,we') return 'weekdays';
    if (!rule.byDay) return 'weekly';
    const own = WEEKDAYS[new Date(`${start.slice(0, 10)}T00:00:00Z`).getUTCDay()];
    const only = rule.byDay.length === 1 ? rule.byDay[0] : undefined;
    return only !== undefined && only.day === own && only.nthOfPeriod === undefined ? 'weekly' : 'custom';
  }
  if (rule.frequency === 'monthly' && !rule.byDay) return 'monthly';
  if (rule.frequency === 'yearly' && !rule.byDay) return 'yearly';
  return 'custom';
}

export function presetRule(preset: Exclude<RepeatPreset, 'custom'>): RecurrenceRule | null {
  switch (preset) {
    case 'none':
      return null;
    case 'daily':
      return { frequency: 'daily' };
    case 'weekdays':
      return {
        frequency: 'weekly',
        byDay: ['mo', 'tu', 'we', 'th', 'fr'].map((day) => ({ day: day as Weekday })),
      };
    case 'weekly':
      return { frequency: 'weekly' };
    case 'monthly':
      return { frequency: 'monthly' };
    case 'yearly':
      return { frequency: 'yearly' };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
