import * as Notifications from 'expo-notifications';
import { remindersToSchedule } from '@nexus-mail/client-core';
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { REMINDER_CHANNEL } from './notifications';

/** Identifiers of the notifications this file schedules start with this, so others are left alone. */
const PREFIX = 'nexus-mail-reminder:';

async function scheduledReminders(): Promise<string[]> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all.map((entry) => entry.identifier).filter((identifier) => identifier.startsWith(PREFIX));
}

/** Removes every reminder scheduled with the system (notifications are off, or the person signed out). */
export async function clearReminders(): Promise<void> {
  await Promise.all((await scheduledReminders()).map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}

/**
 * Schedules the reminders of the next week with the system, so they come when the app is closed. What was scheduled
 * before is replaced, so a changed or removed event does not remind. Without the permission nothing is scheduled.
 */
export async function scheduleReminders(
  events: readonly CalendarEvent[],
  zone: string,
  locale: string,
): Promise<void> {
  const { status } = await Notifications.getPermissionsAsync();
  await clearReminders();
  if (status !== Notifications.PermissionStatus.GRANTED) return;
  for (const { identifier, reminder } of remindersToSchedule(events, new Date(), zone)) {
    const when = reminder.subjectAt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${identifier}`,
      content: { title: reminder.title, body: reminder.location ? `${when} · ${reminder.location}` : when },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: REMINDER_CHANNEL },
    });
  }
}
