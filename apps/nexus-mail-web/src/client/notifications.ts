// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/notifications.ts
// Responsibility:   Implements notifications.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { WebPushApi } from '@nexus-mail/jmap-client';

/** The VAPID key in the form `pushManager.subscribe` expects (URL-safe base64 → bytes). */
export function decodeKey(key: string): Uint8Array<ArrayBuffer> {
  const base64 = (key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export type NotificationsResult = 'enabled' | 'denied' | 'unsupported';

export interface BrowserPush {
  requestPermission: () => Promise<NotificationPermission>;
  register: (script: string) => Promise<ServiceWorkerRegistration>;
  onMessage: (listener: (data: unknown) => void) => void;
}

/**
 * Turns on mail notifications while the webmail is closed: asks for permission, installs the
 * service worker, subscribes to the browser's push service with the server's VAPID key and
 * registers that endpoint with the mail server, then confirms it with the code the server pushes.
 */
export async function enableNotifications(
  api: Pick<WebPushApi, 'applicationServerKey' | 'register' | 'verify'>,
  browser: BrowserPush,
  deviceClientId: string,
): Promise<NotificationsResult> {
  const key = await api.applicationServerKey();
  if (!key) return 'unsupported';
  if ((await browser.requestPermission()) !== 'granted') return 'denied';
  const registration = await browser.register('/sw.js');
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodeKey(key),
  });
  const endpoint = subscription.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { id } = await api.register(deviceClientId, endpoint);
  browser.onMessage((data) => {
    const message = data as {
      type?: string;
      change?: { pushSubscriptionId?: string; verificationCode?: string };
    };
    if (message.type === 'nexus-push-verification' && message.change?.pushSubscriptionId === id) {
      void api.verify(id, message.change.verificationCode ?? '');
    }
  });
  return 'enabled';
}

/** The real browser, or null where the Push API is missing. */
export function browserPush(): BrowserPush | null {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('Notification' in window))
    return null;
  return {
    requestPermission: () => Notification.requestPermission(),
    register: (script) => navigator.serviceWorker.register(script),
    onMessage: (listener) => {
      navigator.serviceWorker.addEventListener('message', (event) => {
        listener(event.data);
      });
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
