// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/reminder-scheduler.ts
// Responsibility:   Implements reminder-scheduler.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { type Reminder, remindersBetween } from '@nexus-mail/domain';

const LAST_KEY = 'nm-reminders-checked';
const FIRED_KEY = 'nm-reminders-fired';
const MAX_FIRED = 300;
/** A reminder that fell due while the app was closed is still shown when it was at most this long ago. */
const CATCH_UP_MS = 15 * 60_000;

export interface ReminderDependencies {
  events: () => readonly CalendarEvent[];
  zone: () => string;
  notify: (reminder: Reminder) => void;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  /**
   * False while the events are still being read from the copy on the device: a look then would find nothing and
   * move the time of the last look past the reminders that fell due while the app was closed.
   */
  ready?: () => boolean;
  now?: () => Date;
}

/** Shows each reminder of an event or task once, when it falls due: while the app is open, and for the ones that fell due just before. */
export class ReminderScheduler {
  private readonly now: () => Date;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly deps: ReminderDependencies) {
    this.now = deps.now ?? (() => new Date());
  }

  private read<T>(key: string, fallback: T): T {
    try {
      const stored = this.deps.storage.getItem(key);
      return stored ? (JSON.parse(stored) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private write(key: string, value: unknown): void {
    try {
      this.deps.storage.setItem(key, JSON.stringify(value));
    } catch {
      // Without storage a reminder may repeat after a reload; showing it twice is better than never.
    }
  }

  /** Looks for reminders due since the last look, shows the new ones and returns them. */
  check(): Reminder[] {
    if (this.deps.ready && !this.deps.ready()) return [];
    const now = this.now();
    const stored = this.read<string | null>(LAST_KEY, null);
    const last = stored ? new Date(stored) : new Date(now.getTime() - CATCH_UP_MS);
    const after = new Date(Math.max(last.getTime(), now.getTime() - CATCH_UP_MS));
    const fired = new Set(this.read<string[]>(FIRED_KEY, []));
    const due = remindersBetween(this.deps.events(), after, now, this.deps.zone()).filter(
      (reminder) => !fired.has(`${reminder.key}@${reminder.at.toISOString()}`),
    );
    for (const reminder of due) {
      fired.add(`${reminder.key}@${reminder.at.toISOString()}`);
      this.deps.notify(reminder);
    }
    this.write(FIRED_KEY, [...fired].slice(-MAX_FIRED));
    this.write(LAST_KEY, now.toISOString());
    return due;
  }

  start(intervalMs = 30_000): () => void {
    this.check();
    this.timer = setInterval(() => {
      this.check();
    }, intervalMs);
    return () => {
      clearInterval(this.timer);
    };
  }
}

/** How far ahead the phone schedules reminders (it keeps a limited number of scheduled notifications). */
export const REMINDER_HORIZON_MS = 7 * 86_400_000;
/** The phone systems keep about 64 scheduled notifications per app; the reminders take fewer. */
export const MAX_SCHEDULED_REMINDERS = 50;

/**
 * The reminders a phone schedules with the system now: the next ones in the week ahead, at most
 * {@link MAX_SCHEDULED_REMINDERS}, each with the identifier that tells it from the others.
 */
export function remindersToSchedule(
  events: readonly CalendarEvent[],
  now: Date,
  zone: string,
): { identifier: string; reminder: Reminder }[] {
  return remindersBetween(events, now, new Date(now.getTime() + REMINDER_HORIZON_MS), zone)
    .slice(0, MAX_SCHEDULED_REMINDERS)
    .map((reminder) => ({ identifier: `${reminder.key}@${reminder.at.toISOString()}`, reminder }));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
