// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/notifications.test.ts
// Responsibility:   Implements notifications.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserPush, decodeKey, enableNotifications } from './notifications';

function browser(permission: NotificationPermission) {
  let listener: ((data: unknown) => void) | null = null;
  const subscribe = vi.fn(() =>
    Promise.resolve({
      toJSON: () => ({ endpoint: 'https://push.example.com/e', keys: { p256dh: 'p', auth: 'a' } }),
    }),
  );
  return {
    push: {
      requestPermission: vi.fn(() => Promise.resolve(permission)),
      register: vi.fn(() =>
        Promise.resolve({ pushManager: { subscribe } } as unknown as ServiceWorkerRegistration),
      ),
      onMessage: (next: (data: unknown) => void) => {
        listener = next;
      },
    },
    subscribe,
    send: (data: unknown) => listener?.(data),
  };
}

function api(key: string | null) {
  return {
    applicationServerKey: vi.fn(() => Promise.resolve(key)),
    register: vi.fn(() => Promise.resolve({ id: 'p1', expires: null })),
    verify: vi.fn(() => Promise.resolve()),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('notifications', () => {
  it('decodes URL-safe base64 keys with or without padding', () => {
    expect([...decodeKey('AQID')]).toEqual([1, 2, 3]);
    expect([...decodeKey('_-8')]).toEqual([255, 239]);
  });

  it('subscribes, registers the endpoint and verifies it with the pushed code', async () => {
    const server = api('AQID');
    const fake = browser('granted');
    expect(await enableNotifications(server, fake.push, 'web-1')).toBe('enabled');
    expect(fake.push.register).toHaveBeenCalledWith('/sw.js');
    expect(fake.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: decodeKey('AQID'),
    });
    expect(server.register).toHaveBeenCalledWith('web-1', {
      endpoint: 'https://push.example.com/e',
      keys: { p256dh: 'p', auth: 'a' },
    });
    fake.send({ type: 'other' });
    fake.send({
      type: 'nexus-push-verification',
      change: { pushSubscriptionId: 'x', verificationCode: 'c' },
    });
    fake.send({ type: 'nexus-push-verification', change: { pushSubscriptionId: 'p1' } });
    fake.send({
      type: 'nexus-push-verification',
      change: { pushSubscriptionId: 'p1', verificationCode: 'code' },
    });
    expect(server.verify.mock.calls).toEqual([
      ['p1', ''],
      ['p1', 'code'],
    ]);
  });

  it('stops without a server key or without permission', async () => {
    expect(await enableNotifications(api(null), browser('granted').push, 'web-1')).toBe('unsupported');
    const refused = browser('denied');
    expect(await enableNotifications(api('AQID'), refused.push, 'web-1')).toBe('denied');
    expect(refused.push.register).not.toHaveBeenCalled();
  });

  it('adapts the browser Push API or reports it missing', () => {
    expect(browserPush()).toBeNull();
    const listeners: ((event: { data: unknown }) => void)[] = [];
    vi.stubGlobal('navigator', {
      serviceWorker: {
        register: vi.fn(() => Promise.resolve('registration')),
        addEventListener: (_: string, listener: (event: { data: unknown }) => void) =>
          listeners.push(listener),
      },
    });
    vi.stubGlobal('Notification', { requestPermission: vi.fn(() => Promise.resolve('granted')) });
    const real = browserPush()!;
    void real.requestPermission();
    void real.register('/sw.js');
    const received: unknown[] = [];
    real.onMessage((data) => received.push(data));
    listeners[0]!({ data: 'hello' });
    expect(received).toEqual(['hello']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
