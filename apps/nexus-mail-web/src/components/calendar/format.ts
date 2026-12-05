// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/format.ts
// Responsibility:   Implements format.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CATEGORY_COLORS } from '@nexus-mail/domain';

const KNOWN: Readonly<Record<string, string | undefined>> = CATEGORY_COLORS;

/** A calendar colour: a name of the palette or a hex value; anything else is grey. */
export function calendarColor(color: string | null | undefined): string {
  if (!color) return CATEGORY_COLORS.gray;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  return KNOWN[color] ?? CATEGORY_COLORS.gray;
}

/** Date at noon, so that formatting in any zone shows the same calendar day. */
export function dateOfDay(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}

export function dayLabel(
  day: string,
  locale: string,
  style: 'long' | 'short' | 'weekday' | 'number',
): string {
  const date = dateOfDay(day);
  if (style === 'number') return String(date.getUTCDate());
  const options: Intl.DateTimeFormatOptions =
    style === 'long'
      ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : style === 'weekday'
        ? { weekday: 'short' }
        : { weekday: 'short', day: 'numeric', month: 'short' };
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);
}

export function monthLabel(day: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    dateOfDay(day),
  );
}

/** `09:30` of a wall-clock text, or the clock of the locale for a 12-hour language. */
export function clockLabel(local: string, locale: string): string {
  const [hours = '0', minutes = '0'] = local.slice(11, 16).split(':');
  const date = new Date(Date.UTC(2000, 0, 1, Number(hours), Number(minutes)));
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(
    date,
  );
}

export function minuteLabel(minute: number, locale: string): string {
  return clockLabel(
    `2000-01-01T${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}:00`,
    locale,
  );
}

/** Title of the range a view shows: a day, a week or a month. */
export function rangeTitle(
  view: 'day' | 'week' | 'month' | 'agenda',
  days: readonly string[],
  locale: string,
): string {
  const first = days[0] ?? '';
  const last = days[days.length - 1] ?? first;
  // A view without days (the agenda before anything is loaded) has no range to name.
  if (first === '') return '';
  if (view === 'day') return dayLabel(first, locale, 'long');
  if (view === 'month') return monthLabel(days[Math.floor(days.length / 2)] ?? first, locale);
  const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return `${format.format(dateOfDay(first))} – ${format.format(dateOfDay(last))}`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
