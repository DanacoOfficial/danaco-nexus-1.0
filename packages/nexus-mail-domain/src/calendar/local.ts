// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/local.ts
// Responsibility:   Implements local.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Local date-times as JSCalendar writes them (`2026-10-12T09:30:00`): no zone, arithmetic on the
 * wall clock. Everything here treats the text as a point on a plain calendar; zones live in `zone.ts`.
 */

export interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

const pad = (value: number, width = 2) => String(value).padStart(width, '0');

export function parseLocal(text: string): LocalParts {
  const match = LOCAL.exec(text);
  if (!match) throw new RangeError(`Not a local date-time: ${text}`);
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4] ?? 0),
    minute: Number(match[5] ?? 0),
    second: Number(match[6] ?? 0),
  };
}

export function formatLocal(parts: LocalParts): string {
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
}

export function isLocal(text: string): boolean {
  return LOCAL.test(text);
}

/** The text read as UTC: a number that grows with the wall clock, for comparing and adding. */
export function localMs(text: string): number {
  const parts = parseLocal(text);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

export function fromLocalMs(ms: number): string {
  const date = new Date(ms);
  return formatLocal({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    second: date.getUTCSeconds(),
  });
}

export function addMinutesLocal(text: string, minutes: number): string {
  return fromLocalMs(localMs(text) + minutes * MINUTE_MS);
}

export function addDaysLocal(text: string, days: number): string {
  const parts = parseLocal(text);
  return fromLocalMs(
    Date.UTC(parts.year, parts.month - 1, parts.day + days, parts.hour, parts.minute, parts.second),
  );
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Same day of month in another month; a day that does not exist there moves to the last day. */
export function addMonthsLocal(text: string, months: number): string {
  const parts = parseLocal(text);
  const index = parts.year * 12 + (parts.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return formatLocal({ ...parts, year, month, day: Math.min(parts.day, daysInMonth(year, month)) });
}

/** 0 is Sunday, as in `Date.getDay`. */
export function weekdayOf(text: string): number {
  return new Date(localMs(text)).getUTCDay();
}

export function dateOf(text: string): string {
  return text.slice(0, 10);
}

export function timeOf(text: string): string {
  return text.slice(11, 16);
}

export function withDate(text: string, date: string): string {
  return `${date}${text.slice(10)}`;
}

export function startOfDayLocal(text: string): string {
  return `${text.slice(0, 10)}T00:00:00`;
}

export function diffMinutes(later: string, earlier: string): number {
  return Math.round((localMs(later) - localMs(earlier)) / MINUTE_MS);
}

export function diffDays(later: string, earlier: string): number {
  return Math.round((localMs(startOfDayLocal(later)) - localMs(startOfDayLocal(earlier))) / DAY_MS);
}

/** Monday-first week start (or Sunday-first) of the day containing `text`. */
export function startOfWeekLocal(text: string, weekStartsOn: 0 | 1): string {
  const offset = (weekdayOf(text) - weekStartsOn + 7) % 7;
  return addDaysLocal(startOfDayLocal(text), -offset);
}

const DURATION = /^(-)?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/;

/** Length of an ISO 8601 duration in minutes (seconds are rounded up); zero for text that is not one. */
export function durationMinutes(duration: string | undefined | null): number {
  const match = DURATION.exec(duration ?? '');
  if (!match) return 0;
  const [, sign, weeks, days, hours, minutes, seconds] = match;
  const total =
    Number(weeks ?? 0) * 10_080 +
    Number(days ?? 0) * 1_440 +
    Number(hours ?? 0) * 60 +
    Number(minutes ?? 0) +
    Math.ceil(Number(seconds ?? 0) / 60);
  return sign ? -total : total;
}

/** `PT1H30M` for 90 minutes, `P1D` for a day; whole days and weeks are kept as days. */
export function formatDuration(totalMinutes: number): string {
  const sign = totalMinutes < 0 ? '-' : '';
  let rest = Math.abs(totalMinutes);
  const days = Math.floor(rest / 1_440);
  rest -= days * 1_440;
  const hours = Math.floor(rest / 60);
  const minutes = rest - hours * 60;
  const time = `${hours ? `${String(hours)}H` : ''}${minutes ? `${String(minutes)}M` : ''}`;
  if (days === 0 && time === '') return 'PT0M';
  return `${sign}P${days ? `${String(days)}D` : ''}${time ? `T${time}` : ''}`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
