// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/layout.ts
// Responsibility:   Implements layout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  addDaysLocal,
  addMonthsLocal,
  dateOf,
  daysInMonth,
  diffMinutes,
  localMs,
  parseLocal,
  startOfDayLocal,
  startOfWeekLocal,
} from './local.js';
import type { Occurrence } from './recurrence.js';
import { convertLocal, instantToLocal, zonedToInstant } from './zone.js';

export type CalendarView = 'day' | 'week' | 'month' | 'agenda';
export const CALENDAR_VIEWS: readonly CalendarView[] = ['day', 'week', 'month', 'agenda'];

export const DAY_MINUTES = 1_440;

/** An occurrence as the person sees it: the wall-clock times in the zone of the screen. */
export interface DisplayItem {
  key: string;
  occurrence: Occurrence;
  allDay: boolean;
  /** For all-day items the first and the day after the last day, as dates at midnight. */
  startLocal: string;
  endLocal: string;
}

export function toDisplayItem(occurrence: Occurrence, zone: string): DisplayItem {
  if (occurrence.allDay)
    return {
      key: occurrence.key,
      occurrence,
      allDay: true,
      startLocal: startOfDayLocal(occurrence.localStart),
      endLocal: startOfDayLocal(occurrence.localEnd),
    };
  return {
    key: occurrence.key,
    occurrence,
    allDay: false,
    startLocal: instantToLocal(occurrence.start, zone),
    endLocal: instantToLocal(occurrence.end, zone),
  };
}

export function toDisplayItems(occurrences: readonly Occurrence[], zone: string): DisplayItem[] {
  return occurrences.map((occurrence) => toDisplayItem(occurrence, zone));
}

/** A timed item laid out in the column of one day: minutes from midnight and the side-by-side slot. */
export interface PlacedItem {
  item: DisplayItem;
  startMinute: number;
  endMinute: number;
  column: number;
  columns: number;
}

const MIN_BLOCK = 20;

export function coversDay(item: DisplayItem, date: string): boolean {
  const dayStart = `${date}T00:00:00`;
  const dayEnd = addDaysLocal(dayStart, 1);
  if (item.endLocal <= item.startLocal) return item.startLocal >= dayStart && item.startLocal < dayEnd;
  return item.startLocal < dayEnd && item.endLocal > dayStart;
}

/** Timed items of one day side by side: items that overlap in time share the width of the column. */
export function placeDay(items: readonly DisplayItem[], date: string): PlacedItem[] {
  const dayStart = `${date}T00:00:00`;
  const clipped = items
    .filter((item) => !item.allDay && coversDay(item, date))
    .map((item) => {
      const startMinute = Math.max(0, diffMinutes(item.startLocal, dayStart));
      const endMinute = Math.min(DAY_MINUTES, diffMinutes(item.endLocal, dayStart));
      return { item, startMinute, endMinute: Math.max(endMinute, startMinute + MIN_BLOCK) };
    })
    .sort((a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute);
  const placed: PlacedItem[] = [];
  let group: PlacedItem[] = [];
  let groupEnd = -1;
  let columnEnds: number[] = [];
  const close = () => {
    for (const entry of group) entry.columns = columnEnds.length;
    group = [];
    columnEnds = [];
    groupEnd = -1;
  };
  for (const entry of clipped) {
    if (entry.startMinute >= groupEnd && group.length > 0) close();
    let column = columnEnds.findIndex((end) => end <= entry.startMinute);
    if (column === -1) column = columnEnds.length;
    columnEnds[column] = entry.endMinute;
    const next: PlacedItem = { ...entry, column, columns: 1 };
    group.push(next);
    placed.push(next);
    groupEnd = Math.max(groupEnd, entry.endMinute);
  }
  close();
  return placed;
}

export function allDayItems(items: readonly DisplayItem[], date: string): DisplayItem[] {
  return items.filter((item) => item.allDay && coversDay(item, date));
}

export function monthMatrix(anchor: string, weekStartsOn: 0 | 1): string[][] {
  const { year, month } = parseLocal(anchor);
  const first = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
  const last = `${first.slice(0, 8)}${String(daysInMonth(year, month)).padStart(2, '0')}`;
  const weeks: string[][] = [];
  for (
    let start = startOfWeekLocal(first, weekStartsOn).slice(0, 10);
    start <= last;
    start = addDaysLocal(`${start}T00:00:00`, 7).slice(0, 10)
  )
    weeks.push(
      Array.from({ length: 7 }, (_, index) => addDaysLocal(`${start}T00:00:00`, index).slice(0, 10)),
    );
  return weeks;
}

export interface ViewRange {
  days: string[];
  from: Date;
  to: Date;
}

/** The days a view shows around an anchor date and the instants that bound them. */
export function viewRange(view: CalendarView, anchor: string, weekStartsOn: 0 | 1, zone: string): ViewRange {
  let days: string[];
  if (view === 'day') days = [anchor];
  else if (view === 'week') {
    const start = startOfWeekLocal(anchor, weekStartsOn).slice(0, 10);
    days = Array.from({ length: 7 }, (_, index) => addDaysLocal(`${start}T00:00:00`, index).slice(0, 10));
  } else if (view === 'month') days = monthMatrix(anchor, weekStartsOn).flat();
  else
    days = Array.from({ length: 30 }, (_, index) => addDaysLocal(`${anchor}T00:00:00`, index).slice(0, 10));
  const first = days[0] ?? anchor;
  const last = days[days.length - 1] ?? anchor;
  return {
    days,
    from: zonedToInstant(`${first}T00:00:00`, zone),
    to: zonedToInstant(addDaysLocal(`${last}T00:00:00`, 1), zone),
  };
}

/** The anchor date after stepping a view one page back (-1) or forward (1). */
export function stepAnchor(view: CalendarView, anchor: string, direction: -1 | 1): string {
  const at = `${anchor}T00:00:00`;
  if (view === 'day') return addDaysLocal(at, direction).slice(0, 10);
  if (view === 'week') return addDaysLocal(at, 7 * direction).slice(0, 10);
  if (view === 'month') return addMonthsLocal(at, direction).slice(0, 10);
  return addDaysLocal(at, 30 * direction).slice(0, 10);
}

/** Items to list in an agenda: grouped by the day they start, in time order. */
export function agendaGroups(
  items: readonly DisplayItem[],
  days: readonly string[],
): { date: string; items: DisplayItem[] }[] {
  return days
    .map((date) => ({
      date,
      items: items
        .filter((item) => coversDay(item, date))
        .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startLocal.localeCompare(b.startLocal)),
    }))
    .filter((group) => group.items.length > 0);
}

export function snapMinutes(minutes: number, step = 15): number {
  return Math.round(minutes / step) * step;
}

/** Wall-clock start (screen zone) after moving an item to a day and a minute of that day. */
export function movedStart(date: string, minute: number): string {
  const total = Math.max(0, Math.min(DAY_MINUTES - 1, minute));
  const hours = Math.floor(total / 60);
  return `${date}T${String(hours).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}:00`;
}

/**
 * JMAP patch that moves an occurrence to a start given in the zone of the screen: the start is
 * converted into the event's own zone, so a meeting kept in another zone stays in it.
 */
export function moveStartPatch(
  item: DisplayItem,
  newStartDisplay: string,
  zone: string,
): Record<string, unknown> {
  const event = item.occurrence.event;
  if (item.allDay) return { start: startOfDayLocal(newStartDisplay) };
  return { start: convertLocal(newStartDisplay, zone, event.timeZone ?? zone) };
}

export function resizeDurationMinutes(item: DisplayItem, newEndDisplay: string): number {
  return Math.max(5, diffMinutes(newEndDisplay, item.startLocal));
}

export function dayOfInstant(instant: Date, zone: string): string {
  return dateOf(instantToLocal(instant, zone));
}

export function sameLocalDay(a: string, b: string): boolean {
  return localMs(startOfDayLocal(a)) === localMs(startOfDayLocal(b));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
