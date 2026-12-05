// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/follow-up.ts
// Responsibility:   Implements follow-up.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Keywords that carry a follow-up date and a snooze time on the message itself, so every client sees them. */
const DUE_PREFIX = '$due-';
const SNOOZE_PREFIX = '$snooze-';
export const PINNED_KEYWORD = '$pinned';
export const SNOOZED_KEYWORD = '$snoozed';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Keyword of a follow-up due on `date` (YYYY-MM-DD). */
export function dueKeyword(date: string): string {
  if (!DATE.test(date)) throw new RangeError(`Not a date: ${date}`);
  return `${DUE_PREFIX}${date}`;
}

/** Due dates of a message; the earliest first. */
export function dueDates(keywords: Readonly<Record<string, true>>): string[] {
  return Object.keys(keywords)
    .filter((keyword) => keyword.startsWith(DUE_PREFIX) && DATE.test(keyword.slice(DUE_PREFIX.length)))
    .map((keyword) => keyword.slice(DUE_PREFIX.length))
    .sort();
}

/** Overdue means due before today in the reader's calendar (`today` is YYYY-MM-DD). */
export function isOverdue(due: string, today: string): boolean {
  return due < today;
}

export function localDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Keyword that wakes the message at `at` (minute precision, UTC). */
export function snoozeKeyword(at: Date): string {
  return `${SNOOZE_PREFIX}${at.toISOString().slice(0, 16).replace(/[-:]/g, '')}Z`;
}

const SNOOZE = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})Z$/i;

/** When a snoozed message returns, or null for a message that is not snoozed. */
export function snoozeUntil(keywords: Readonly<Record<string, true>>): Date | null {
  const times: Date[] = [];
  for (const keyword of Object.keys(keywords)) {
    if (!keyword.toLowerCase().startsWith(SNOOZE_PREFIX)) continue;
    const match = SNOOZE.exec(keyword.slice(SNOOZE_PREFIX.length));
    if (!match) continue;
    const [, year, month, day, hour, minute] = match.map(Number);
    times.push(new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0)));
  }
  times.sort((a, b) => a.getTime() - b.getTime());
  return times[0] ?? null;
}

export interface SnoozeChoice {
  id: 'later' | 'tomorrow' | 'weekend' | 'nextWeek';
  at: Date;
}

function at(base: Date, daysAhead: number, hour: number): Date {
  const result = new Date(base);
  result.setDate(result.getDate() + daysAhead);
  result.setHours(hour, 0, 0, 0);
  return result;
}

/** Ready-made wake-up times in the user's local time: this evening, tomorrow, the weekend, next week. */
export function snoozeChoices(now: Date): SnoozeChoice[] {
  const choices: SnoozeChoice[] = [];
  if (now.getHours() < 17) choices.push({ id: 'later', at: at(now, 0, 18) });
  choices.push({ id: 'tomorrow', at: at(now, 1, 8) });
  const day = now.getDay();
  const toSaturday = (6 - day + 7) % 7 || 7;
  if (day !== 0 && day !== 6) choices.push({ id: 'weekend', at: at(now, toSaturday, 9) });
  const toMonday = (8 - day) % 7 || 7;
  choices.push({ id: 'nextWeek', at: at(now, toMonday, 8) });
  return choices;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
