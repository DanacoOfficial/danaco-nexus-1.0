// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/push/push-gateway.test.ts
// Responsibility:   Implements push-gateway.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { SignedOutError } from '@nexus-mail/client-core';
import { describe, expect, it, vi } from 'vitest';
import { httpPushGateway } from './push-gateway';

function setup(respond: (url: string, init?: RequestInit) => Response, token: string | null = 'home') {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: String(input), init });
    return Promise.resolve(respond(String(input), init));
  }) as unknown as typeof fetch;
  return {
    calls,
    gateway: httpPushGateway('https://mail.example/', () => Promise.resolve(token), fetchImpl),
  };
}

describe('httpPushGateway', () => {
  it('registers the device token with the Home bearer token', async () => {
    const { gateway, calls } = setup(() =>
      Response.json({ id: 'g1', endpoint: 'https://mail.example/push/g1' }),
    );
    expect(await gateway.register({ platform: 'android', token: 'fcm-token' }, 'dev-1')).toEqual({
      id: 'g1',
      endpoint: 'https://mail.example/push/g1',
    });
    expect(calls[0]?.url).toBe('https://mail.example/v1/me/push-devices');
    expect((calls[0]?.init.headers as Record<string, string>)['authorization']).toBe('Bearer home');
    expect(JSON.parse(calls[0]?.init.body as string)).toEqual({
      platform: 'android',
      token: 'fcm-token',
      deviceClientId: 'dev-1',
    });
  });

  it('refuses an answer that is refused or incomplete', async () => {
    await expect(
      setup(() => new Response('', { status: 403 })).gateway.register({ platform: 'ios', token: 't' }, 'd'),
    ).rejects.toThrow('HTTP 403');
    await expect(
      setup(() => Response.json({ id: 'x' })).gateway.register({ platform: 'ios', token: 't' }, 'd'),
    ).rejects.toThrow('incomplete');
  });

  it('reads the verification code once it has arrived', async () => {
    expect(await setup(() => Response.json({ code: 'abc' })).gateway.verification('g/1')).toBe('abc');
    const { gateway, calls } = setup(() => new Response('', { status: 404 }));
    expect(await gateway.verification('g/1')).toBeNull();
    expect(calls[0]?.url).toBe('https://mail.example/v1/me/push-devices/g%2F1/verification');
    expect(await setup(() => Response.json({})).gateway.verification('g')).toBeNull();
    await expect(setup(() => new Response('', { status: 500 })).gateway.verification('g')).rejects.toThrow(
      'HTTP 500',
    );
  });

  it('removes a registration, tolerating one that is gone', async () => {
    const { gateway, calls } = setup(() => new Response(null, { status: 204 }));
    await gateway.unregister('g1');
    expect(calls[0]?.init.method).toBe('DELETE');
    await expect(
      setup(() => new Response('', { status: 404 })).gateway.unregister('g1'),
    ).resolves.toBeUndefined();
    await expect(setup(() => new Response('', { status: 500 })).gateway.unregister('g1')).rejects.toThrow(
      'HTTP 500',
    );
  });

  it('needs the person to be signed in', async () => {
    await expect(setup(() => Response.json({}), null).gateway.verification('g')).rejects.toBeInstanceOf(
      SignedOutError,
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
