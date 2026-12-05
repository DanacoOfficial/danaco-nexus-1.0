// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/recurrence.ts
// Responsibility:   Implements recurrence.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type {
  CalendarEvent,
  EventInput,
  NthWeekday,
  OccurrenceOverride,
  RecurrenceRule,
  Weekday,
} from '@nexus-mail/jmap-client';
import {
  addDaysLocal,
  addMinutesLocal,
  daysInMonth,
  diffDays,
  durationMinutes,
  parseLocal,
  startOfWeekLocal,
  weekdayOf,
} from './local.js';
import { omit } from './omit.js';
import { instantToLocal, zonedToInstant } from './zone.js';

export const WEEKDAYS: readonly Weekday[] = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];

/** One event on the calendar: a single event, or one instance of a series, with its override applied. */
export interface Occurrence {
  key: string;
  eventId: string;
  uid: string | null;
  recurrenceId: string | null;
  start: Date;
  end: Date;
  localStart: string;
  localEnd: string;
  allDay: boolean;
  isRecurring: boolean;
  isException: boolean;
  event: CalendarEvent;
}

const MAX_OCCURRENCES = 50_000;
const DAY_MINUTES = 1_440;

const weekdayIndex = (day: Weekday) => WEEKDAYS.indexOf(day);
const pad = (value: number) => String(value).padStart(2, '0');
const dateText = (year: number, month: number, day: number) =>
  `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;

function weekdayDays(year: number, month: number, rule: NthWeekday): number[] {
  const days: number[] = [];
  const total = daysInMonth(year, month);
  for (let day = 1; day <= total; day += 1)
    if (new Date(Date.UTC(year, month - 1, day)).getUTCDay() === weekdayIndex(rule.day)) days.push(day);
  if (rule.nthOfPeriod === undefined) return days;
  const index = rule.nthOfPeriod > 0 ? rule.nthOfPeriod - 1 : days.length + rule.nthOfPeriod;
  const picked = days[index];
  return picked === undefined ? [] : [picked];
}

function monthDays(year: number, month: number, rule: RecurrenceRule, fallbackDay: number): number[] {
  const total = daysInMonth(year, month);
  let days: number[] | null = null;
  if (rule.byMonthDay?.length)
    days = rule.byMonthDay
      .map((day) => (day > 0 ? day : total + day + 1))
      .filter((day) => day >= 1 && day <= total);
  if (rule.byDay?.length) {
    const weekdays = new Set(rule.byDay.flatMap((entry) => weekdayDays(year, month, entry)));
    days = days ? days.filter((day) => weekdays.has(day)) : [...weekdays];
  }
  if (!days) days = fallbackDay <= total ? [fallbackDay] : [];
  return [...new Set(days)].sort((a, b) => a - b);
}

function pickPositions<T>(items: readonly T[], positions: readonly number[] | undefined): T[] {
  if (!positions?.length) return [...items];
  const chosen = new Set<number>();
  for (const position of positions) {
    const index = position > 0 ? position - 1 : items.length + position;
    if (index >= 0 && index < items.length) chosen.add(index);
  }
  return [...chosen].sort((a, b) => a - b).map((index) => items[index] as T);
}

function allowedByFilters(date: string, rule: RecurrenceRule): boolean {
  const parts = parseLocal(date);
  if (rule.byMonth?.length && !rule.byMonth.includes(String(parts.month))) return false;
  if (rule.byMonthDay?.length) {
    const total = daysInMonth(parts.year, parts.month);
    if (!rule.byMonthDay.some((day) => (day > 0 ? day : total + day + 1) === parts.day)) return false;
  }
  return !rule.byDay?.length || rule.byDay.some((entry) => weekdayIndex(entry.day) === weekdayOf(date));
}

function* dailyDates(startDate: string, rule: RecurrenceRule, skipTo: string): Generator<string> {
  const interval = Math.max(1, rule.interval ?? 1);
  const jump =
    rule.count === undefined ? Math.max(0, Math.floor((diffDays(skipTo, startDate) - 1) / interval) - 1) : 0;
  for (let n = jump; ; n += 1) {
    const date = addDaysLocal(startDate, n * interval).slice(0, 10);
    if (allowedByFilters(date, rule)) yield date;
  }
}

function* weeklyDates(startDate: string, rule: RecurrenceRule, skipTo: string): Generator<string> {
  const interval = Math.max(1, rule.interval ?? 1);
  const firstDay = weekdayIndex(rule.firstDayOfWeek ?? 'mo') === 0 ? 0 : 1;
  const weekStart = startOfWeekLocal(startDate, firstDay);
  const days = rule.byDay?.length
    ? rule.byDay.map((entry) => weekdayIndex(entry.day))
    : [weekdayOf(startDate)];
  const offsets = [...new Set(days)].map((day) => (day - firstDay + 7) % 7).sort((a, b) => a - b);
  const weeks = Math.floor(diffDays(skipTo, startDate) / (7 * interval)) - 1;
  const jump = rule.count === undefined ? Math.max(0, weeks) : 0;
  for (let n = jump; ; n += 1) {
    const week = addDaysLocal(weekStart, 7 * n * interval);
    const dates = offsets.map((offset) => addDaysLocal(week, offset).slice(0, 10));
    for (const date of pickPositions(dates, rule.bySetPosition))
      if (
        date >= startDate &&
        (!rule.byMonth?.length || rule.byMonth.includes(String(parseLocal(date).month)))
      )
        yield date;
  }
}

function* monthlyDates(startDate: string, rule: RecurrenceRule): Generator<string> {
  const interval = Math.max(1, rule.interval ?? 1);
  const first = parseLocal(startDate);
  for (let n = 0; ; n += 1) {
    const index = first.year * 12 + (first.month - 1) + n * interval;
    const year = Math.floor(index / 12);
    const month = (index % 12) + 1;
    if (rule.byMonth?.length && !rule.byMonth.includes(String(month))) continue;
    const dates = monthDays(year, month, rule, first.day).map((day) => dateText(year, month, day));
    for (const date of pickPositions(dates, rule.bySetPosition)) if (date >= startDate) yield date;
  }
}

function* yearlyDates(startDate: string, rule: RecurrenceRule): Generator<string> {
  const interval = Math.max(1, rule.interval ?? 1);
  const first = parseLocal(startDate);
  const months = rule.byMonth?.length ? rule.byMonth.map(Number).sort((a, b) => a - b) : [first.month];
  for (let n = 0; ; n += 1) {
    const year = first.year + n * interval;
    const dates = months.flatMap((month) =>
      monthDays(year, month, rule, first.day).map((day) => dateText(year, month, day)),
    );
    for (const date of pickPositions(dates, rule.bySetPosition)) if (date >= startDate) yield date;
  }
}

function candidateDates(startDate: string, rule: RecurrenceRule, skipTo: string): Generator<string> {
  switch (rule.frequency) {
    case 'daily':
      return dailyDates(startDate, rule, skipTo);
    case 'weekly':
      return weeklyDates(startDate, rule, skipTo);
    case 'monthly':
      return monthlyDates(startDate, rule);
    case 'yearly':
      return yearlyDates(startDate, rule);
  }
}

function pastUntil(
  local: string,
  zone: string | null | undefined,
  until: string,
  fallbackZone: string,
): boolean {
  if (until.endsWith('Z'))
    return zonedToInstant(local, zone, fallbackZone).getTime() > new Date(until).getTime();
  return local > (until.length === 10 ? `${until}T23:59:59` : until);
}

/**
 * Local starts of a series in order, beginning with the event's own start. Without a count the
 * generator may begin shortly before `skipTo` instead of at the start, to stay fast on old series.
 */
function* seriesStarts(event: CalendarEvent, skipTo: string, fallbackZone: string): Generator<string> {
  const start = event.start as string;
  yield start;
  const rule = event.recurrenceRule;
  if (!rule) return;
  const time = start.slice(10);
  let produced = 1;
  for (const date of candidateDates(start.slice(0, 10), rule, skipTo)) {
    const local = `${date}${time}`;
    if (local <= start) continue;
    if (rule.until && pastUntil(local, event.timeZone, rule.until, fallbackZone)) return;
    produced += 1;
    if (rule.count !== undefined && produced > rule.count) return;
    if (produced > MAX_OCCURRENCES) return;
    yield local;
  }
}

function withoutExcluded(override: OccurrenceOverride): Partial<EventInput> {
  return omit(override, 'excluded');
}

function build(
  master: CalendarEvent,
  recurrenceId: string | null,
  patch: Partial<EventInput> | undefined,
  fallbackZone: string,
): Occurrence {
  const own = recurrenceId === null ? {} : { start: recurrenceId };
  const merged: CalendarEvent = {
    ...omit(master, 'recurrenceOverrides', 'recurrenceRule'),
    ...own,
    ...patch,
  };
  const localStart = merged.start ?? recurrenceId ?? '';
  const allDay = merged.showWithoutTime === true;
  const length = durationMinutes(merged.duration);
  const minutes = allDay ? Math.max(DAY_MINUTES, length) : length;
  const start = zonedToInstant(localStart, merged.timeZone, fallbackZone);
  const localEnd = addMinutesLocal(localStart, minutes);
  const end = allDay
    ? zonedToInstant(localEnd, merged.timeZone, fallbackZone)
    : new Date(start.getTime() + minutes * 60_000);
  return {
    key: `${master.id}|${recurrenceId ?? ''}`,
    eventId: master.id,
    uid: master.uid ?? null,
    recurrenceId,
    start,
    end,
    localStart,
    localEnd,
    allDay,
    isRecurring: Boolean(master.recurrenceRule),
    isException: patch !== undefined,
    event: merged,
  };
}

function overlaps(occurrence: Occurrence, from: Date, to: Date): boolean {
  if (occurrence.end.getTime() <= occurrence.start.getTime())
    return occurrence.start >= from && occurrence.start < to;
  return occurrence.start < to && occurrence.end > from;
}

const byTime = (a: Occurrence, b: Occurrence) =>
  a.start.getTime() - b.start.getTime() || a.key.localeCompare(b.key);

/**
 * The occurrences of an event that overlap the instants `[from, to)`, in time order. Floating events
 * (no zone) are read in `fallbackZone`. Removed occurrences are left out, changed ones carry their
 * override, and an override that matches no occurrence is an extra one.
 */
export function expandEvent(event: CalendarEvent, from: Date, to: Date, fallbackZone = 'UTC'): Occurrence[] {
  if (!event.start || event['@type'] === 'Task') return [];
  if (!event.recurrenceRule) {
    const single = build(event, null, undefined, fallbackZone);
    return overlaps(single, from, to) ? [single] : [];
  }
  const found: Occurrence[] = [];
  const seen = new Set<string>();
  const skipTo = addDaysLocal(instantToLocal(from, event.timeZone ?? fallbackZone), -2).slice(0, 10);
  for (const local of seriesStarts(event, skipTo, fallbackZone)) {
    seen.add(local);
    const override = event.recurrenceOverrides?.[local];
    if (!override?.excluded) {
      const occurrence = build(event, local, override ? withoutExcluded(override) : undefined, fallbackZone);
      if (overlaps(occurrence, from, to)) found.push(occurrence);
    }
    if (zonedToInstant(local, event.timeZone, fallbackZone) >= to) break;
  }
  for (const [recurrenceId, override] of Object.entries(event.recurrenceOverrides ?? {})) {
    if (seen.has(recurrenceId) || override.excluded) continue;
    const extra = build(event, recurrenceId, withoutExcluded(override), fallbackZone);
    if (overlaps(extra, from, to)) found.push(extra);
  }
  return found.sort(byTime);
}

export function expandEvents(
  events: readonly CalendarEvent[],
  from: Date,
  to: Date,
  fallbackZone = 'UTC',
): Occurrence[] {
  return events.flatMap((event) => expandEvent(event, from, to, fallbackZone)).sort(byTime);
}

/** How many occurrences of the series come before the one with this recurrence id. */
export function occurrencesBefore(event: CalendarEvent, recurrenceId: string, fallbackZone = 'UTC'): number {
  if (!event.start) return 0;
  let count = 0;
  for (const local of seriesStarts(event, event.start.slice(0, 10), fallbackZone)) {
    if (local >= recurrenceId) break;
    count += 1;
  }
  return count;
}

/** JMAP patch changing one occurrence of a series. */
export function occurrencePatch(
  event: CalendarEvent,
  recurrenceId: string,
  changes: Partial<EventInput>,
): Record<string, unknown> {
  const current = event.recurrenceOverrides?.[recurrenceId];
  return {
    [`recurrenceOverrides/${recurrenceId}`]: { ...(current ? withoutExcluded(current) : {}), ...changes },
  };
}

/** JMAP patch removing one occurrence from the series. */
export function excludeOccurrence(recurrenceId: string): Record<string, unknown> {
  return { [`recurrenceOverrides/${recurrenceId}`]: { excluded: true } };
}

export interface SeriesSplit {
  /** Patch of the existing series: it now ends before the changed occurrence. */
  truncate: Record<string, unknown>;
  /** The new series that continues from the changed occurrence on. */
  created: EventInput;
}

/**
 * "This and the following": the old series ends just before the occurrence, and a new one starts
 * there with the changes. A series with a count continues with the occurrences that were left.
 */
export function splitSeries(
  event: CalendarEvent,
  recurrenceId: string,
  changes: Partial<EventInput>,
  fallbackZone = 'UTC',
): SeriesSplit {
  const rule = event.recurrenceRule;
  if (!rule) throw new RangeError('The event is not a series');
  const before = occurrencesBefore(event, recurrenceId, fallbackZone);
  const rest = omit(event, 'id', 'uid', 'recurrenceOverrides');
  const endingRule = omit(rule, 'count');
  const truncate: Record<string, unknown> = {
    recurrenceRule: { ...endingRule, until: addMinutesLocal(recurrenceId, -1) },
  };
  const carried: Record<string, OccurrenceOverride> = {};
  for (const [key, override] of Object.entries(event.recurrenceOverrides ?? {})) {
    if (key < recurrenceId) continue;
    truncate[`recurrenceOverrides/${key}`] = null;
    carried[key] = override;
  }
  const continued: RecurrenceRule = {
    ...rule,
    ...(rule.count === undefined ? {} : { count: Math.max(1, rule.count - before) }),
  };
  const created: EventInput = {
    ...rest,
    ...changes,
    start: changes.start ?? recurrenceId,
    recurrenceRule: changes.recurrenceRule === undefined ? continued : changes.recurrenceRule,
    ...(changes.recurrenceRule === undefined && Object.keys(carried).length > 0
      ? { recurrenceOverrides: carried }
      : {}),
  };
  return { truncate, created };
}

/** The rule with the series ending on a date (inclusive); the count is dropped. */
export function endSeriesOn(rule: RecurrenceRule, date: string): RecurrenceRule {
  return { ...omit(rule, 'count'), until: `${date}T23:59:59` };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
