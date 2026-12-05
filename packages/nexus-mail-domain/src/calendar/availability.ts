// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/availability.ts
// Responsibility:   Implements availability.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { BusyPeriod } from '@nexus-mail/jmap-client';
import { addDaysLocal } from './local.js';
import type { Occurrence } from './recurrence.js';
import { zonedToInstant } from './zone.js';

/** A stretch of time in milliseconds since the epoch, start included and end excluded. */
export interface Period {
  start: number;
  end: number;
}

export interface WorkHours {
  /** Days of the week, 0 for Sunday. */
  days: readonly number[];
  startMinute: number;
  endMinute: number;
  timeZone: string;
}

export const DEFAULT_WORK_HOURS: Omit<WorkHours, 'timeZone'> = {
  days: [1, 2, 3, 4, 5],
  startMinute: 540,
  endMinute: 1020,
};

const MINUTE_MS = 60_000;

export function mergePeriods(periods: readonly Period[]): Period[] {
  const sorted = [...periods].filter((entry) => entry.end > entry.start).sort((a, b) => a.start - b.start);
  const merged: Period[] = [];
  for (const period of sorted) {
    const last = merged[merged.length - 1];
    if (last && period.start <= last.end) last.end = Math.max(last.end, period.end);
    else merged.push({ ...period });
  }
  return merged;
}

/** Periods in which the owner of the occurrences is busy: events that are not free, cancelled or declined. */
export function busyFromOccurrences(
  occurrences: readonly Occurrence[],
  myAddresses: readonly string[] = [],
): Period[] {
  const mine = new Set(myAddresses.map((address) => `mailto:${address.toLowerCase()}`));
  return mergePeriods(
    occurrences
      .filter((occurrence) => {
        const { event } = occurrence;
        if (event['@type'] === 'Task' || event.freeBusyStatus === 'free' || event.status === 'cancelled')
          return false;
        const declined = Object.values(event.participants ?? {}).some(
          (participant) =>
            mine.has(participant.calendarAddress.toLowerCase()) &&
            participant.participationStatus === 'declined',
        );
        return !declined;
      })
      .map((occurrence) => ({ start: occurrence.start.getTime(), end: occurrence.end.getTime() })),
  );
}

export function busyFromServer(periods: readonly BusyPeriod[]): Period[] {
  return mergePeriods(
    periods.map((entry) => ({
      start: new Date(entry.utcStart).getTime(),
      end: new Date(entry.utcEnd).getTime(),
    })),
  );
}

export function isFree(busy: readonly Period[], start: number, end: number): boolean {
  return !busy.some((period) => period.start < end && period.end > start);
}

/** Working periods of every day between two instants, in the zone of the work hours. */
export function workPeriods(hours: WorkHours, from: Date, to: Date): Period[] {
  const periods: Period[] = [];
  const first = new Date(from.getTime() - 86_400_000).toISOString().slice(0, 10);
  const last = new Date(to.getTime() + 86_400_000).toISOString().slice(0, 10);
  for (let date = first; date <= last; date = addDaysLocal(`${date}T00:00:00`, 1).slice(0, 10)) {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (!hours.days.includes(weekday)) continue;
    const at = (minute: number) =>
      zonedToInstant(
        `${date}T${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}:00`,
        hours.timeZone,
      ).getTime();
    const start = Math.max(at(hours.startMinute), from.getTime());
    const end = Math.min(at(hours.endMinute), to.getTime());
    if (end > start) periods.push({ start, end });
  }
  return periods;
}

export interface SlotQuery {
  from: Date;
  to: Date;
  minutes: number;
  stepMinutes?: number;
  hours: WorkHours;
  /** Slots may not start before this instant (notice period, "now"). */
  notBefore?: Date;
}

/** Start instants at which a meeting of the given length fits in working time and avoids every busy period. */
export function freeSlots(busy: readonly Period[], query: SlotQuery): number[] {
  const step = (query.stepMinutes ?? 30) * MINUTE_MS;
  const length = query.minutes * MINUTE_MS;
  const merged = mergePeriods(busy);
  const earliest = query.notBefore?.getTime() ?? 0;
  const slots: number[] = [];
  for (const window of workPeriods(query.hours, query.from, query.to)) {
    const aligned = Math.ceil(Math.max(window.start, earliest) / step) * step;
    for (let start = aligned; start + length <= window.end; start += step)
      if (isFree(merged, start, start + length)) slots.push(start);
  }
  return slots;
}

/** Times that suit every participant: the busy periods of all of them are laid together. */
export function commonSlots(
  participants: readonly (readonly Period[])[],
  query: SlotQuery,
  limit = 12,
): number[] {
  return freeSlots(participants.flat(), query).slice(0, limit);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
