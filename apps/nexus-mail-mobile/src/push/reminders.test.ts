// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/push/reminders.test.ts
// Responsibility:   Implements reminders.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CalendarEvent } from '@nexus-mail/jmap-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getPermissionsAsync: vi.fn(),
  getAllScheduledNotificationsAsync: vi.fn(),
  cancelScheduledNotificationAsync: vi.fn(() => Promise.resolve()),
  scheduleNotificationAsync: vi.fn(() => Promise.resolve('id')),
  remindersToSchedule: vi.fn(),
}));

vi.mock('expo-notifications', () => ({
  getPermissionsAsync: mocks.getPermissionsAsync,
  getAllScheduledNotificationsAsync: mocks.getAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync: mocks.cancelScheduledNotificationAsync,
  scheduleNotificationAsync: mocks.scheduleNotificationAsync,
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
vi.mock('./notifications', () => ({ REMINDER_CHANNEL: 'reminders' }));
vi.mock('@nexus-mail/client-core', () => ({ remindersToSchedule: mocks.remindersToSchedule }));

const reminders = await import('./reminders');

const at = new Date('2026-11-06T08:45:00Z');
const entry = (identifier: string, location?: string) => ({
  identifier,
  reminder: { at, title: `Spotkanie ${identifier}`, subjectAt: new Date('2026-11-06T09:00:00Z'), ...(location ? { location } : {}) },
});

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
  mocks.getAllScheduledNotificationsAsync.mockResolvedValue([]);
  mocks.remindersToSchedule.mockReturnValue([]);
  // The state kept between calls is cleared by a call that removes everything.
  await reminders.clearReminders();
  vi.clearAllMocks();
});

describe('scheduling reminders with the system', () => {
  it('schedules every reminder of the coming week with its time and place, in the channel of reminders', async () => {
    mocks.remindersToSchedule.mockReturnValue([entry('a'), entry('b', 'Sala 3')]);
    await reminders.scheduleReminders([{ id: 'e1' } as CalendarEvent], 'UTC', 'en-GB');
    expect(mocks.remindersToSchedule).toHaveBeenCalledWith([{ id: 'e1' }], expect.any(Date), 'UTC');
    expect(mocks.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    expect(mocks.scheduleNotificationAsync).toHaveBeenNthCalledWith(1, {
      identifier: 'nexus-mail-reminder:a',
      content: { title: 'Spotkanie a', body: '09:00' },
      trigger: { type: 'date', date: at, channelId: 'reminders' },
    });
    expect(mocks.scheduleNotificationAsync).toHaveBeenNthCalledWith(2, expect.objectContaining({ content: { title: 'Spotkanie b', body: '09:00 · Sala 3' } }));
  });

  it('does not schedule again what is already scheduled', async () => {
    mocks.remindersToSchedule.mockReturnValue([entry('a')]);
    await reminders.scheduleReminders([], 'UTC', 'en-GB');
    await reminders.scheduleReminders([], 'UTC', 'en-GB');
    expect(mocks.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('replaces the reminders of a changed calendar and leaves the notifications of others alone', async () => {
    mocks.remindersToSchedule.mockReturnValue([entry('a')]);
    await reminders.scheduleReminders([], 'UTC', 'en-GB');
    mocks.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'nexus-mail-reminder:a' },
      { identifier: 'someone-else' },
    ]);
    mocks.remindersToSchedule.mockReturnValue([entry('c')]);
    await reminders.scheduleReminders([], 'UTC', 'en-GB');
    expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('nexus-mail-reminder:a');
    expect(mocks.scheduleNotificationAsync).toHaveBeenLastCalledWith(expect.objectContaining({ identifier: 'nexus-mail-reminder:c' }));
  });

  it('schedules nothing and removes what there is when notifications are not allowed', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'denied' });
    mocks.getAllScheduledNotificationsAsync.mockResolvedValue([{ identifier: 'nexus-mail-reminder:old' }]);
    await reminders.scheduleReminders([], 'UTC', 'en-GB');
    expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('nexus-mail-reminder:old');
    expect(mocks.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(mocks.remindersToSchedule).not.toHaveBeenCalled();
  });

  it('removes every reminder at sign-out, and schedules again afterwards', async () => {
    mocks.remindersToSchedule.mockReturnValue([entry('a')]);
    await reminders.scheduleReminders([], 'UTC', 'en-GB');
    mocks.getAllScheduledNotificationsAsync.mockResolvedValue([{ identifier: 'nexus-mail-reminder:a' }]);
    await reminders.clearReminders();
    expect(mocks.cancelScheduledNotificationAsync).toHaveBeenCalledWith('nexus-mail-reminder:a');
    mocks.getAllScheduledNotificationsAsync.mockResolvedValue([]);
    await reminders.scheduleReminders([], 'UTC', 'en-GB');
    expect(mocks.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('runs the calls one after another, also after a call that failed', async () => {
    const order: string[] = [];
    mocks.getPermissionsAsync.mockImplementationOnce(async () => {
      order.push('first');
      await Promise.resolve();
      throw new Error('system error');
    });
    const first = reminders.scheduleReminders([], 'UTC', 'en-GB');
    mocks.getPermissionsAsync.mockImplementationOnce(() => {
      order.push('second');
      return Promise.resolve({ status: 'granted' });
    });
    const second = reminders.scheduleReminders([], 'UTC', 'en-GB');
    await expect(first).rejects.toThrow('system error');
    await second;
    expect(order).toEqual(['first', 'second']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
