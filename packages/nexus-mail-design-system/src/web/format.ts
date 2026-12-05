// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/format.ts
// Responsibility:   Implements format.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Date labels of the message list, following Outlook and Gmail: time for today, weekday within the
 * last week, day and month within the year, full date otherwise.
 */
export function listDate(value: string | Date, now: Date, locale: string, timeZone?: string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const zone = timeZone ? { timeZone } : {};
  const day = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', { ...zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      d,
    );
  if (day(date) === day(now)) {
    return new Intl.DateTimeFormat(locale, { ...zone, hour: '2-digit', minute: '2-digit' }).format(date);
  }
  const age = now.getTime() - date.getTime();
  if (age > 0 && age < 6 * 86_400_000)
    return new Intl.DateTimeFormat(locale, { ...zone, weekday: 'short' }).format(date);
  const sameYear =
    new Intl.DateTimeFormat('en-CA', { ...zone, year: 'numeric' }).format(date) ===
    new Intl.DateTimeFormat('en-CA', { ...zone, year: 'numeric' }).format(now);
  return new Intl.DateTimeFormat(
    locale,
    sameYear ? { ...zone, day: 'numeric', month: 'short' } : { ...zone, dateStyle: 'short' },
  ).format(date);
}

/** Human size of attachments: B, KB, MB, GB with one decimal above ten units of the previous size. */
export function fileSize(bytes: number, locale: string): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value)} ${units[unit] ?? 'B'}`;
}

/** Display name of a sender or recipient; falls back to the address. */
export function personLabel(person: { name: string | null; email: string } | undefined): string {
  if (!person) return '';
  return person.name?.trim() || person.email;
}

const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

/** True for a plain address of the form local@domain.tld; display names and lists are rejected. */
export function isEmailAddress(value: string): boolean {
  return EMAIL.test(value.trim());
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
