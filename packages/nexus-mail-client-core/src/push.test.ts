// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/push.test.ts
// Responsibility:   Implements push.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { genericNotification, PushRegistrar, PushRegistrationError } from './push.js';

function setup(
  overrides: { created?: unknown; code?: (attempt: number) => string | null; notUpdated?: boolean } = {},
) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const client = {
    call: vi.fn((name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      if ('create' in args)
        return Promise.resolve({
          created: 'created' in overrides ? overrides.created : { push: { id: 'sub-1' } },
        });
      if ('update' in args)
        return Promise.resolve(
          overrides.notUpdated
            ? { notUpdated: { 'sub-1': { type: 'invalidProperties' } } }
            : { updated: { 'sub-1': null } },
        );
      return Promise.resolve({});
    }),
  };
  let attempt = 0;
  const gateway = {
    register: vi.fn(() => Promise.resolve({ id: 'g1', endpoint: 'https://gw.example/v1/push/g1' })),
    verification: vi.fn(() => Promise.resolve((overrides.code ?? (() => 'code-1'))(attempt++))),
    unregister: vi.fn(() => Promise.resolve()),
  };
  const sleep = vi.fn(() => Promise.resolve());
  return {
    calls,
    client,
    gateway,
    sleep,
    registrar: new PushRegistrar(client as never, gateway, { attempts: 3, sleep }),
  };
}

describe('PushRegistrar', () => {
  it('subscribes the gateway endpoint and confirms it with the verification code', async () => {
    const { registrar, calls, gateway } = setup();
    expect(await registrar.register({ platform: 'android', token: 'fcm' }, 'device-1')).toEqual({
      gatewayId: 'g1',
      subscriptionId: 'sub-1',
    });
    expect(gateway.register).toHaveBeenCalledWith({ platform: 'android', token: 'fcm' }, 'device-1');
    expect(calls[0]?.args).toEqual({
      create: {
        push: {
          deviceClientId: 'device-1',
          url: 'https://gw.example/v1/push/g1',
          // New mail is the type `EmailDelivery` (ADR-0074); `Email` also changes when a message is only read or moved.
          types: ['EmailDelivery', 'CalendarEvent'],
        },
      },
    });
    expect(calls[1]?.args).toEqual({ update: { 'sub-1': { verificationCode: 'code-1' } } });
  });

  it('waits for the code to arrive', async () => {
    const { registrar, sleep } = setup({ code: (attempt) => (attempt < 2 ? null : 'late') });
    await registrar.register({ platform: 'ios', token: 'apns' }, 'd');
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it('removes the gateway entry when the server refuses the subscription', async () => {
    const { registrar, gateway } = setup({ created: null });
    await expect(registrar.register({ platform: 'ios', token: 't' }, 'd')).rejects.toMatchObject({
      reason: 'rejected',
    });
    expect(gateway.unregister).toHaveBeenCalledWith('g1');
  });

  it('gives up cleanly when the code never arrives or is refused', async () => {
    for (const overrides of [{ code: () => null }, { notUpdated: true }]) {
      const { registrar, gateway, calls } = setup(overrides);
      await expect(registrar.register({ platform: 'android', token: 't' }, 'd')).rejects.toBeInstanceOf(
        PushRegistrationError,
      );
      expect(calls.at(-1)?.args).toEqual({ destroy: ['sub-1'] });
      expect(gateway.unregister).toHaveBeenCalledWith('g1');
    }
  });

  it('removes a registration from both sides', async () => {
    const { registrar, calls, gateway } = setup();
    await registrar.remove({ gatewayId: 'g1', subscriptionId: 'sub-1' });
    expect(calls[0]?.args).toEqual({ destroy: ['sub-1'] });
    expect(gateway.unregister).toHaveBeenCalledWith('g1');
  });
});

describe('genericNotification', () => {
  it('never claims fewer than one message', () => {
    expect(genericNotification(null)).toEqual({ count: 1 });
    expect(genericNotification(0)).toEqual({ count: 1 });
    expect(genericNotification(7)).toEqual({ count: 7 });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
