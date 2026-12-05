// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/push/notifications.test.ts
// Responsibility:   Implements notifications.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  platform: { OS: 'android' as 'android' | 'ios' },
  device: { isDevice: true },
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: vi.fn(() => Promise.resolve()),
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  getDevicePushTokenAsync: vi.fn(),
  setBadgeCountAsync: vi.fn(() => Promise.resolve()),
}));

vi.mock('react-native', () => ({ Platform: mocks.platform }));
vi.mock('expo-device', () => mocks.device);
vi.mock('expo-notifications', () => ({
  setNotificationHandler: mocks.setNotificationHandler,
  setNotificationChannelAsync: mocks.setNotificationChannelAsync,
  getPermissionsAsync: mocks.getPermissionsAsync,
  requestPermissionsAsync: mocks.requestPermissionsAsync,
  getDevicePushTokenAsync: mocks.getDevicePushTokenAsync,
  setBadgeCountAsync: mocks.setBadgeCountAsync,
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  AndroidNotificationVisibility: { SECRET: -1, PRIVATE: 0 },
}));

const { configureNotifications, devicePushToken, MAIL_CHANNEL, REMINDER_CHANNEL, setBadge } = await import('./notifications');

beforeEach(() => {
  vi.clearAllMocks();
  mocks.platform.OS = 'android';
  mocks.device.isDevice = true;
});

describe('showing notifications', () => {
  it('shows a notification that arrives while the app is open, with a badge but no sound', async () => {
    configureNotifications({ mail: 'Poczta', reminders: 'Przypomnienia' });
    const handler = mocks.setNotificationHandler.mock.calls[0]![0] as { handleNotification: () => Promise<unknown> };
    expect(await handler.handleNotification()).toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: true,
    });
  });

  it('makes a quiet channel for mail and a loud one for reminders on Android, and none elsewhere', () => {
    configureNotifications({ mail: 'Poczta', reminders: 'Przypomnienia' });
    expect(mocks.setNotificationChannelAsync).toHaveBeenCalledWith(MAIL_CHANNEL, { name: 'Poczta', importance: 3, lockscreenVisibility: -1 });
    expect(mocks.setNotificationChannelAsync).toHaveBeenCalledWith(REMINDER_CHANNEL, { name: 'Przypomnienia', importance: 4, lockscreenVisibility: 0 });
    mocks.setNotificationChannelAsync.mockClear();
    mocks.platform.OS = 'ios';
    configureNotifications({ mail: 'Poczta', reminders: 'Przypomnienia' });
    expect(mocks.setNotificationChannelAsync).not.toHaveBeenCalled();
  });
});

describe('push token of the platform', () => {
  it('is none on a device that cannot receive push (an emulator)', async () => {
    mocks.device.isDevice = false;
    expect(await devicePushToken()).toEqual({ permission: 'unsupported', token: null });
    expect(mocks.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('is returned for the platform once the permission is there, without asking again', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
    mocks.getDevicePushTokenAsync.mockResolvedValue({ data: 'fcm-token' });
    expect(await devicePushToken()).toEqual({ permission: 'granted', token: { platform: 'android', token: 'fcm-token' } });
    expect(mocks.requestPermissionsAsync).not.toHaveBeenCalled();
    mocks.platform.OS = 'ios';
    mocks.getDevicePushTokenAsync.mockResolvedValue({ data: 12345 });
    expect((await devicePushToken()).token).toEqual({ platform: 'ios', token: '12345' });
  });

  it('asks for the permission when it was not given, and reports a refusal', async () => {
    mocks.getPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    mocks.requestPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    expect(await devicePushToken()).toEqual({ permission: 'denied', token: null });
    expect(mocks.getDevicePushTokenAsync).not.toHaveBeenCalled();
    mocks.requestPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
    mocks.getDevicePushTokenAsync.mockResolvedValue({ data: 'apns' });
    expect((await devicePushToken()).permission).toBe('granted');
  });
});

describe('badge', () => {
  it('shows the number of unread messages', async () => {
    await setBadge(4);
    expect(mocks.setBadgeCountAsync).toHaveBeenCalledWith(4);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
