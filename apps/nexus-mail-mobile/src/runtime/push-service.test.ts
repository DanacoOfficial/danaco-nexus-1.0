// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/push-service.test.ts
// Responsibility:   Implements push-service.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailAccount } from '@nexus-mail/client-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  values: new Map<string, string>(),
  devicePushToken: vi.fn(),
  register: vi.fn(),
  remove: vi.fn(),
  registrars: [] as unknown[][],
  gateways: [] as unknown[][],
  accessToken: vi.fn(),
}));

vi.mock('expo-crypto', () => ({ randomUUID: () => 'generated-uuid' }));
vi.mock('../push/notifications', () => ({ devicePushToken: mocks.devicePushToken }));
vi.mock('../push/push-gateway', () => ({
  httpPushGateway: (...args: unknown[]) => {
    mocks.gateways.push(args);
    return { gateway: true };
  },
}));
vi.mock('./auth', () => ({
  auth: { accessToken: mocks.accessToken },
  endpoints: { mailTokenUrl: 'https://poczta.example.pl/v1/mail-tokens' },
}));
vi.mock('./kv', () => ({
  kv: {
    getItem: (key: string) => mocks.values.get(key) ?? null,
    setItem: (key: string, value: string) => void mocks.values.set(key, value),
    removeItem: (key: string) => void mocks.values.delete(key),
  },
}));
vi.mock('@nexus-mail/client-core', () => ({
  PushRegistrar: class {
    register = mocks.register;
    remove = mocks.remove;
    constructor(...args: unknown[]) {
      mocks.registrars.push(args);
    }
  },
}));

const { disablePush, enablePush, releasePush } = await import('./push-service');

const account = { client: { id: 'client' } } as unknown as MailAccount;
const registration = { subscriptionId: 's1' };

beforeEach(() => {
  mocks.values.clear();
  vi.clearAllMocks();
  mocks.registrars.length = 0;
  mocks.gateways.length = 0;
});

describe('turning push on', () => {
  it('registers the token of the platform once, under a client identifier made on first use', async () => {
    mocks.devicePushToken.mockResolvedValue({ permission: 'granted', token: { platform: 'android', token: 'fcm' } });
    mocks.register.mockResolvedValue(registration);
    expect(await enablePush(account)).toBe('registered');
    expect(mocks.register).toHaveBeenCalledWith({ platform: 'android', token: 'fcm' }, 'generated-uuid');
    expect(mocks.values.get('push.deviceClientId')).toBe('generated-uuid');
    expect(mocks.values.get('push.registration')).toBe(JSON.stringify(registration));
    expect(mocks.registrars[0]?.[0]).toBe(account.client);
    expect(mocks.gateways[0]?.[0]).toBe('https://poczta.example.pl');
    await (mocks.gateways[0]![1] as () => Promise<unknown>)();
    expect(mocks.accessToken).toHaveBeenCalledWith();
  });

  it('keeps the client identifier of the device and does not register twice', async () => {
    mocks.values.set('push.deviceClientId', 'kept-uuid');
    mocks.devicePushToken.mockResolvedValue({ permission: 'granted', token: { platform: 'ios', token: 'apns' } });
    mocks.register.mockResolvedValue(registration);
    await enablePush(account);
    expect(mocks.register).toHaveBeenCalledWith({ platform: 'ios', token: 'apns' }, 'kept-uuid');
    expect(await enablePush(account)).toBe('registered');
    expect(mocks.register).toHaveBeenCalledTimes(1);
    expect(mocks.devicePushToken).toHaveBeenCalledTimes(1);
  });

  it('reports the permission when there is no token', async () => {
    mocks.devicePushToken.mockResolvedValue({ permission: 'denied', token: null });
    expect(await enablePush(account)).toBe('denied');
    expect(mocks.register).not.toHaveBeenCalled();
    expect(mocks.values.has('push.registration')).toBe(false);
  });
});

describe('turning push off', () => {
  it('removes the registration at the server and forgets it', async () => {
    mocks.values.set('push.registration', JSON.stringify(registration));
    mocks.remove.mockResolvedValue(undefined);
    await disablePush(account);
    expect(mocks.remove).toHaveBeenCalledWith(registration);
    expect(mocks.values.has('push.registration')).toBe(false);
  });

  it('has nothing to remove for a device that was never registered', async () => {
    await disablePush(account);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('keeps the registration when the server refuses to remove it', async () => {
    mocks.values.set('push.registration', JSON.stringify(registration));
    mocks.remove.mockRejectedValue(new Error('down'));
    await expect(disablePush(account)).rejects.toThrow('down');
    expect(mocks.values.has('push.registration')).toBe(true);
  });

  it('forgets the registration at sign-out whatever the server answers, with or without an account', async () => {
    mocks.values.set('push.registration', JSON.stringify(registration));
    mocks.remove.mockRejectedValue(new Error('down'));
    await expect(releasePush(account)).rejects.toThrow('down');
    expect(mocks.values.has('push.registration')).toBe(false);
    mocks.values.set('push.registration', JSON.stringify(registration));
    await releasePush(null);
    expect(mocks.values.has('push.registration')).toBe(false);
    expect(mocks.remove).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
