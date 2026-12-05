// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/zone.ts
// Responsibility:   Implements zone.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { fromLocalMs, localMs } from './local.js';

/**
 * Conversion between wall-clock time in an IANA zone and instants. A local time that does not exist
 * (the hour skipped when clocks go forward) is read with the offset before the change, so it lands
 * after the gap; one that happens twice (clocks go back) means its first occurrence, as RFC 5545 says.
 */

const MINUTE_MS = 60_000;
const formats = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formats.set(timeZone, format);
  }
  return format;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** Minutes the zone is ahead of UTC at an instant (120 for Warsaw in summer). */
export function offsetMinutes(instant: Date | number, timeZone: string): number {
  const time = typeof instant === 'number' ? instant : instant.getTime();
  const whole = Math.floor(time / 1000) * 1000;
  const values: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(whole))
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  const wall = Date.UTC(
    values['year'] ?? 1970,
    (values['month'] ?? 1) - 1,
    values['day'] ?? 1,
    values['hour'] ?? 0,
    values['minute'] ?? 0,
    values['second'] ?? 0,
  );
  return Math.round((wall - whole) / MINUTE_MS);
}

/** The instant a wall-clock time has in a zone; a null zone is the zone of `fallback` (floating time). */
export function zonedToInstant(local: string, timeZone: string | null | undefined, fallback = 'UTC'): Date {
  const zone = timeZone ?? fallback;
  const wall = localMs(local);
  const before = offsetMinutes(wall - 86_400_000, zone);
  const after = offsetMinutes(wall + 86_400_000, zone);
  const candidates = new Set<number>();
  for (const offset of new Set([before, after])) {
    const instant = wall - offset * MINUTE_MS;
    if (offsetMinutes(instant, zone) === offset) candidates.add(instant);
  }
  if (candidates.size > 0) return new Date(Math.min(...candidates));
  return new Date(wall - before * MINUTE_MS);
}

/** Wall-clock time of an instant in a zone. */
export function instantToLocal(instant: Date | number, timeZone: string): string {
  const time = typeof instant === 'number' ? instant : instant.getTime();
  return fromLocalMs(Math.floor(time / 1000) * 1000 + offsetMinutes(time, timeZone) * MINUTE_MS);
}

/** Moves a wall-clock time from one zone to another through the instant. */
export function convertLocal(local: string, from: string | null | undefined, to: string): string {
  return instantToLocal(zonedToInstant(local, from, to), to);
}

/** `+02:00` for 120 minutes. */
export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const absolute = Math.abs(minutes);
  return `${sign}${String(Math.floor(absolute / 60)).padStart(2, '0')}:${String(absolute % 60).padStart(2, '0')}`;
}

/** Whether the zone shifts its clock somewhere in the year of the instant. */
export function observesDaylightSaving(timeZone: string, year: number): boolean {
  const offsets = new Set<number>();
  for (let month = 0; month < 12; month += 1) offsets.add(offsetMinutes(Date.UTC(year, month, 15), timeZone));
  return offsets.size > 1;
}

const COMMON = [
  'Europe/Warsaw',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Europe/Kyiv',
  'Europe/Lisbon',
  'Europe/Moscow',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Pacific/Auckland',
  'UTC',
];

/** Zones to choose from: the ones the runtime knows, or a short list when it cannot enumerate them. */
export function timeZoneChoices(): string[] {
  const supported = (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
  const all = supported ? supported('timeZone') : COMMON;
  return [...new Set([...COMMON, ...all])];
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
