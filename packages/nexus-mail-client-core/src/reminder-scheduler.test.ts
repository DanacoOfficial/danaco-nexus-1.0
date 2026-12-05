// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/reminder-scheduler.test.ts
// Responsibility:   Implements reminder-scheduler.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_SCHEDULED_REMINDERS, ReminderScheduler, remindersToSchedule } from './reminder-scheduler.js';

const meeting: CalendarEvent = {
  id: 'm',
  calendarIds: {},
  title: 'Spotkanie',
  start: '2026-10-12T09:00:00',
  timeZone: 'Europe/Warsaw',
  duration: 'PT1H',
  alerts: { a: { trigger: { offset: '-PT15M' } } },
};

function memory(): Pick<Storage, 'getItem' | 'setItem'> {
  const data = new Map<string, string>();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

function setup(clock: { at: Date }, storage = memory(), ready?: () => boolean) {
  const shown: string[] = [];
  const scheduler = new ReminderScheduler({
    events: () => [meeting],
    ...(ready ? { ready } : {}),
    zone: () => 'Europe/Warsaw',
    notify: (reminder) => shown.push(reminder.title),
    storage,
    now: () => clock.at,
  });
  return { scheduler, shown, storage };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('reminders of the app', () => {
  it('shows a reminder once when it falls due', () => {
    const clock = { at: new Date('2026-10-12T06:40:00Z') };
    const { scheduler, shown } = setup(clock);
    expect(scheduler.check()).toEqual([]);
    clock.at = new Date('2026-10-12T06:46:00Z');
    expect(scheduler.check().map((reminder) => reminder.key)).toEqual(['m||a']);
    clock.at = new Date('2026-10-12T06:50:00Z');
    expect(scheduler.check()).toEqual([]);
    expect(shown).toEqual(['Spotkanie']);
  });

  it('catches up with a reminder that fell due shortly before the app was opened, but not an old one', () => {
    const recent = setup({ at: new Date('2026-10-12T06:50:00Z') });
    expect(recent.scheduler.check()).toHaveLength(1);
    const old = setup({ at: new Date('2026-10-12T08:00:00Z') });
    expect(old.scheduler.check()).toEqual([]);
  });

  it('does not repeat a reminder after a reload that kept the storage', () => {
    const storage = memory();
    const clock = { at: new Date('2026-10-12T06:46:00Z') };
    expect(setup(clock, storage).scheduler.check()).toHaveLength(1);
    expect(setup(clock, storage).scheduler.check()).toEqual([]);
  });

  it('survives a storage that fails', () => {
    const broken = {
      getItem: () => {
        throw new Error('no storage');
      },
      setItem: () => {
        throw new Error('no storage');
      },
    };
    expect(setup({ at: new Date('2026-10-12T06:46:00Z') }, broken).scheduler.check()).toHaveLength(1);
  });

  it('checks again at intervals until stopped', () => {
    vi.useFakeTimers();
    const clock = { at: new Date('2026-10-12T06:40:00Z') };
    const { scheduler, shown } = setup(clock);
    const stop = scheduler.start(1_000);
    clock.at = new Date('2026-10-12T06:46:00Z');
    vi.advanceTimersByTime(1_000);
    expect(shown).toEqual(['Spotkanie']);
    stop();
    clock.at = new Date('2026-10-12T07:46:00Z');
    vi.advanceTimersByTime(5_000);
    expect(shown).toHaveLength(1);
  });
});

describe('a look before the events are read', () => {
  it('finds nothing and keeps the reminders that fell due meanwhile for the next look', () => {
    const clock = { at: new Date('2026-10-12T06:50:00Z') };
    let loaded = false;
    const { scheduler, shown } = setup(clock, memory(), () => loaded);
    expect(scheduler.check()).toEqual([]);
    loaded = true;
    expect(scheduler.check().map((reminder) => reminder.title)).toEqual(['Spotkanie']);
    expect(shown).toEqual(['Spotkanie']);
  });
});

describe('reminders a phone schedules with the system', () => {
  const week = (title: string, day: number): CalendarEvent => ({
    ...meeting,
    id: `e${String(day)}`,
    title,
    start: `2026-10-${String(day).padStart(2, '0')}T09:00:00`,
  });

  it('takes the reminders of the week ahead, in order, with identifiers', () => {
    const now = new Date('2026-10-12T05:00:00Z');
    const picked = remindersToSchedule([week('Później', 14), week('Wcześniej', 13), week('Za miesiąc', 30)], now, 'Europe/Warsaw');
    expect(picked.map((entry) => entry.reminder.title)).toEqual(['Wcześniej', 'Później']);
    expect(new Set(picked.map((entry) => entry.identifier)).size).toBe(2);
  });

  it('keeps no more than the system holds', () => {
    const many = Array.from({ length: 80 }, (_, index) => ({
      ...meeting,
      id: `m${String(index)}`,
      start: '2026-10-13T09:00:00',
      alerts: { a: { trigger: { offset: `-PT${String(index + 1)}M` } } },
    }));
    expect(remindersToSchedule(many, new Date('2026-10-12T05:00:00Z'), 'Europe/Warsaw')).toHaveLength(MAX_SCHEDULED_REMINDERS);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
