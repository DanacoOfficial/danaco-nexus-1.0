// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/format.ts
// Responsibility:   Implements format.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export type DatePreset = 'date' | 'dateLong' | 'time' | 'dateTime' | 'weekday' | 'monthYear';

const PRESETS: Record<DatePreset, Intl.DateTimeFormatOptions> = {
  date: { dateStyle: 'medium' },
  dateLong: { dateStyle: 'long' },
  time: { hour: '2-digit', minute: '2-digit' },
  dateTime: { dateStyle: 'medium', timeStyle: 'short' },
  weekday: { weekday: 'long' },
  monthYear: { month: 'long', year: 'numeric' },
};

export interface FormatContext {
  locale: string;
  timeZone?: string | undefined;
}

function toDate(value: Date | string | number): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${String(value)}`);
  return date;
}

export function formatDate(
  context: FormatContext,
  value: Date | string | number,
  preset: DatePreset = 'date',
): string {
  const zone = context.timeZone ? { timeZone: context.timeZone } : {};
  return new Intl.DateTimeFormat(context.locale, { ...PRESETS[preset], ...zone }).format(toDate(value));
}

export function formatNumber(
  context: FormatContext,
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(context.locale, options).format(value);
}

export function formatPercent(context: FormatContext, fraction: number, fractionDigits = 0): string {
  return formatNumber(context, fraction, { style: 'percent', maximumFractionDigits: fractionDigits });
}

const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
];

/** "3 minuty temu", "za 2 dni": the largest unit that fits the distance between the two moments. */
export function formatRelativeTime(
  context: FormatContext,
  value: Date | string | number,
  now: Date = new Date(),
): string {
  // Hermes (React Native on Android) has no Intl.RelativeTimeFormat; the phone shows the date and time instead.
  const Relative = (Intl as Partial<typeof Intl>).RelativeTimeFormat;
  if (!Relative) return formatDate(context, value, 'dateTime');
  const seconds = Math.round((toDate(value).getTime() - now.getTime()) / 1000);
  const [unit, size] = UNITS.find(([, length]) => Math.abs(seconds) >= length) ??
    UNITS[UNITS.length - 1] ?? ['second', 1];
  return new Relative(context.locale, { numeric: 'auto' }).format(
    Math.round(seconds / size),
    unit,
  );
}

export function formatList(context: FormatContext, items: readonly string[]): string {
  const List = (Intl as Partial<typeof Intl>).ListFormat;
  if (!List) return items.join(', ');
  return new List(context.locale, { style: 'long', type: 'conjunction' }).format(items);
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

/** File size with binary steps and one decimal below ten units: 1,2 MB, 48 KB. */
export function formatBytes(context: FormatContext, bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${formatNumber(context, value, { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${BYTE_UNITS[unit] ?? 'B'}`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
