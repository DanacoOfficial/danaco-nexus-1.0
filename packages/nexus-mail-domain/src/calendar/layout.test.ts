// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/layout.test.ts
// Responsibility:   Implements layout.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  agendaGroups,
  allDayItems,
  coversDay,
  dayOfInstant,
  monthMatrix,
  movedStart,
  moveStartPatch,
  placeDay,
  resizeDurationMinutes,
  sameLocalDay,
  snapMinutes,
  stepAnchor,
  toDisplayItems,
  viewRange,
} from './layout.js';
import { expandEvents } from './recurrence.js';

const WARSAW = 'Europe/Warsaw';
const timed = (
  id: string,
  start: string,
  duration: string,
  extra: Partial<CalendarEvent> = {},
): CalendarEvent => ({
  id,
  calendarIds: {},
  title: id,
  start,
  timeZone: WARSAW,
  duration,
  ...extra,
});

function items(events: CalendarEvent[], zone = WARSAW) {
  return toDisplayItems(
    expandEvents(events, new Date('2026-10-11T00:00:00Z'), new Date('2026-10-20T00:00:00Z'), WARSAW),
    zone,
  );
}

describe('placing items in a day', () => {
  it('puts overlapping items side by side and lets the others use the full width', () => {
    const day = items([
      timed('A', '2026-10-12T09:00:00', 'PT2H'),
      timed('B', '2026-10-12T10:00:00', 'PT1H'),
      timed('C', '2026-10-12T13:00:00', 'PT1H'),
    ]);
    expect(
      placeDay(day, '2026-10-12').map((p) => [
        p.item.occurrence.event.title,
        p.startMinute,
        p.endMinute,
        p.column,
        p.columns,
      ]),
    ).toEqual([
      ['A', 540, 660, 0, 2],
      ['B', 600, 660, 1, 2],
      ['C', 780, 840, 0, 1],
    ]);
  });

  it('gives a short item a visible height and clips an item that crosses midnight', () => {
    const day = items([
      timed('short', '2026-10-12T08:00:00', 'PT0M'),
      timed('night', '2026-10-12T23:00:00', 'PT3H'),
    ]);
    const first = placeDay(day, '2026-10-12');
    expect(first.find((p) => p.item.key.startsWith('short'))).toMatchObject({
      startMinute: 480,
      endMinute: 500,
    });
    expect(first.find((p) => p.item.key.startsWith('night'))).toMatchObject({
      startMinute: 1_380,
      endMinute: 1_440,
    });
    expect(placeDay(day, '2026-10-13').find((p) => p.item.key.startsWith('night'))).toMatchObject({
      startMinute: 0,
      endMinute: 120,
    });
  });

  it('shows a meeting in the zone of the screen', () => {
    const [item] = items([timed('M', '2026-10-12T09:00:00', 'PT1H')], 'America/New_York');
    expect(item?.startLocal).toBe('2026-10-12T03:00:00');
  });

  it('lists all-day items on each day they cover', () => {
    const holiday = items([
      timed('H', '2026-10-12T00:00:00', 'P2D', { showWithoutTime: true, timeZone: null }),
    ]);
    expect(allDayItems(holiday, '2026-10-12')).toHaveLength(1);
    expect(allDayItems(holiday, '2026-10-13')).toHaveLength(1);
    expect(allDayItems(holiday, '2026-10-14')).toHaveLength(0);
    expect(placeDay(holiday, '2026-10-12')).toEqual([]);
    const [only] = holiday;
    expect(only && coversDay(only, '2026-10-13')).toBe(true);
  });
});

describe('views', () => {
  it('lists the days a view shows and the instants that bound them', () => {
    const week = viewRange('week', '2026-10-14', 1, WARSAW);
    expect(week.days).toHaveLength(7);
    expect(week.days[0]).toBe('2026-10-12');
    expect(week.from.toISOString()).toBe('2026-10-11T22:00:00.000Z');
    expect(week.to.toISOString()).toBe('2026-10-18T22:00:00.000Z');
    expect(viewRange('day', '2026-10-14', 1, WARSAW).days).toEqual(['2026-10-14']);
    expect(viewRange('month', '2026-10-14', 1, WARSAW).days).toHaveLength(35);
    expect(viewRange('agenda', '2026-10-14', 1, WARSAW).days).toHaveLength(30);
    expect(viewRange('week', '2026-10-14', 0, WARSAW).days[0]).toBe('2026-10-11');
  });

  it('builds the weeks of a month', () => {
    const weeks = monthMatrix('2026-10-14', 1);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.[0]).toBe('2026-09-28');
    expect(weeks[4]?.[6]).toBe('2026-11-01');
    expect(monthMatrix('2027-02-10', 1)).toHaveLength(4);
  });

  it('steps by the size of the view', () => {
    expect(stepAnchor('day', '2026-10-31', 1)).toBe('2026-11-01');
    expect(stepAnchor('week', '2026-10-14', -1)).toBe('2026-10-07');
    expect(stepAnchor('month', '2026-01-31', 1)).toBe('2026-02-28');
    expect(stepAnchor('agenda', '2026-10-14', 1)).toBe('2026-11-13');
  });

  it('groups an agenda by day with all-day items first', () => {
    const list = items([
      timed('late', '2026-10-12T15:00:00', 'PT1H'),
      timed('early', '2026-10-12T08:00:00', 'PT1H'),
      timed('holiday', '2026-10-12T00:00:00', 'P1D', { showWithoutTime: true, timeZone: null }),
      timed('other', '2026-10-14T10:00:00', 'PT1H'),
    ]);
    const groups = agendaGroups(list, ['2026-10-12', '2026-10-13', '2026-10-14']);
    expect(groups.map((group) => group.date)).toEqual(['2026-10-12', '2026-10-14']);
    expect(groups[0]?.items.map((item) => item.occurrence.event.title)).toEqual(['holiday', 'early', 'late']);
  });
});

describe('moving and resizing', () => {
  it('snaps minutes and builds a start from a day and a minute', () => {
    expect(snapMinutes(37)).toBe(30);
    expect(snapMinutes(38)).toBe(45);
    expect(snapMinutes(52, 30)).toBe(60);
    expect(movedStart('2026-10-12', 545)).toBe('2026-10-12T09:05:00');
    expect(movedStart('2026-10-12', -20)).toBe('2026-10-12T00:00:00');
    expect(movedStart('2026-10-12', 5_000)).toBe('2026-10-12T23:59:00');
  });

  it('keeps a meeting in its own zone when it is dragged on a screen set to another zone', () => {
    const [item] = items([timed('M', '2026-10-12T09:00:00', 'PT1H')], 'America/New_York');
    if (!item) throw new Error('item expected');
    expect(moveStartPatch(item, '2026-10-12T04:00:00', 'America/New_York')).toEqual({
      start: '2026-10-12T10:00:00',
    });
    expect(resizeDurationMinutes(item, '2026-10-12T05:30:00')).toBe(150);
    expect(resizeDurationMinutes(item, '2026-10-12T03:01:00')).toBe(5);
  });

  it('moves an all-day item by whole days and a floating one without conversion', () => {
    const [holiday] = items([
      timed('H', '2026-10-12T00:00:00', 'P1D', { showWithoutTime: true, timeZone: null }),
    ]);
    if (!holiday) throw new Error('item expected');
    expect(moveStartPatch(holiday, '2026-10-15T13:00:00', WARSAW)).toEqual({ start: '2026-10-15T00:00:00' });
    const [floating] = items([timed('F', '2026-10-12T09:00:00', 'PT1H', { timeZone: null })]);
    if (!floating) throw new Error('item expected');
    expect(moveStartPatch(floating, '2026-10-12T11:00:00', WARSAW)).toEqual({ start: '2026-10-12T11:00:00' });
  });

  it('names the day of an instant', () => {
    expect(dayOfInstant(new Date('2026-10-12T22:30:00Z'), WARSAW)).toBe('2026-10-13');
    expect(sameLocalDay('2026-10-12T01:00:00', '2026-10-12T23:00:00')).toBe(true);
    expect(sameLocalDay('2026-10-12T23:00:00', '2026-10-13T00:00:00')).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
