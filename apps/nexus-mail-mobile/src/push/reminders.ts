// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/push/reminders.ts
// Responsibility:   Implements reminders.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as Notifications from 'expo-notifications';
import { remindersToSchedule } from '@nexus-mail/client-core';
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { REMINDER_CHANNEL } from './notifications';

/** Identifiers of the notifications this file schedules start with this, so others are left alone. */
const PREFIX = 'nexus-mail-reminder:';

/** Calls go one after another: a change of the calendar during scheduling must not interleave with it. */
let running: Promise<void> = Promise.resolve();
/** What is scheduled now, so that an unchanged calendar does not cancel and schedule everything again. */
let scheduled: string | null = null;

function inOrder(work: () => Promise<void>): Promise<void> {
  running = running.then(work, work);
  return running;
}

async function cancelAll(): Promise<void> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const ours = all.map((entry) => entry.identifier).filter((identifier) => identifier.startsWith(PREFIX));
  await Promise.all(ours.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  scheduled = null;
}

/** Removes every reminder scheduled with the system (notifications are off, or the person signed out). */
export function clearReminders(): Promise<void> {
  return inOrder(cancelAll);
}

/**
 * Schedules the reminders of the next week with the system, so they come when the app is closed. What was scheduled
 * before is replaced, so a changed or removed event does not remind. Without the permission nothing is scheduled.
 */
export function scheduleReminders(events: readonly CalendarEvent[], zone: string, locale: string): Promise<void> {
  return inOrder(async () => {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== Notifications.PermissionStatus.GRANTED) {
      await cancelAll();
      return;
    }
    const next = remindersToSchedule(events, new Date(), zone).map(({ identifier, reminder }) => {
      const when = reminder.subjectAt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
      return { identifier, at: reminder.at, title: reminder.title, body: reminder.location ? `${when} · ${reminder.location}` : when };
    });
    const signature = JSON.stringify(next);
    if (signature === scheduled) return;
    await cancelAll();
    for (const entry of next) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${PREFIX}${entry.identifier}`,
        content: { title: entry.title, body: entry.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: entry.at, channelId: REMINDER_CHANNEL },
      });
    }
    scheduled = signature;
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
