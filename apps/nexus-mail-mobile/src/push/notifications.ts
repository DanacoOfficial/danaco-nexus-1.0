// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/push/notifications.ts
// Responsibility:   Implements notifications.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { DeviceToken } from '@nexus-mail/client-core';

export const MAIL_CHANNEL = 'mail';
export const REMINDER_CHANNEL = 'reminders';

/** A notification that arrives while the app is open is shown too: it only says that mail came. */
export function configureNotifications(channelNames: { mail: string; reminders: string }): void {
  Notifications.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: true,
      }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync(MAIL_CHANNEL, {
      name: channelNames.mail,
      importance: Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.SECRET,
    });
    void Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: channelNames.reminders,
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
  }
}

export type PushPermission = 'granted' | 'denied' | 'unsupported';

/** Asks for permission and returns the push token of the platform (FCM on Android, APNs on iOS). */
export async function devicePushToken(): Promise<{ permission: PushPermission; token: DeviceToken | null }> {
  if (!Device.isDevice) return { permission: 'unsupported', token: null };
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== Notifications.PermissionStatus.GRANTED)
    ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== Notifications.PermissionStatus.GRANTED) return { permission: 'denied', token: null };
  const native = await Notifications.getDevicePushTokenAsync();
  return {
    permission: 'granted',
    token: { platform: Platform.OS === 'ios' ? 'ios' : 'android', token: String(native.data) },
  };
}

export async function setBadge(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
