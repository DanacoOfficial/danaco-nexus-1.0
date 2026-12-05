// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/unit/backchannel-logout.test.ts
// Responsibility:   Implements backchannel-logout.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { endedAtHome } from '../../src/home/home-logout';
import { BackchannelLogoutService } from '../../src/oauth/backchannel-logout.service';

const EVENT = 'http://schemas.openid.net/event/backchannel-logout';
const SUB = '3f1d6c52-7a0e-4b8f-9c61-2d4e8a5b7c10';

function valkey() {
  const store = new Map<string, string>();
  return {
    store,
    get: async (key: string) => store.get(key) ?? null,
    del: async (key: string) => (store.delete(key) ? 1 : 0),
    set: async (key: string, value: string, ...flags: (string | number)[]) => {
      if (flags.includes('NX') && store.has(key)) return null;
      store.set(key, value);
      return 'OK';
    },
  };
}

function setup(payload: Record<string, unknown> | Error, openSessions: string[] = ['s-1', 's-2']) {
  const records = valkey();
  const verifyLogoutToken = vi.fn(async () => {
    if (payload instanceof Error) throw payload;
    return payload;
  });
  const revokeSession = vi.fn(async () => undefined);
  const record = vi.fn(async () => undefined);
  const db = {
    select: () => ({ from: () => ({ where: async () => openSessions.map((id) => ({ id })) }) }),
  };
  const service = new BackchannelLogoutService(
    { configured: true, verifyLogoutToken } as never,
    { accountOf: async () => 'account-1' } as never,
    { revokeSession } as never,
    { record } as never,
    db as never,
    records as never,
  );
  return { service, records, revokeSession, record };
}

const valid = {
  iss: 'https://home',
  aud: 'nexus-one-desktop',
  iat: 1_000,
  jti: 'j-1',
  events: { [EVENT]: {} },
};

describe('back-channel logout of Nexus Home in Sync', () => {
  it('ends the access tokens of one Home session named by sid', async () => {
    const { service, records, revokeSession } = setup({ ...valid, sid: 'sid-1', sub: SUB });
    await service.receive('token');
    expect(await endedAtHome(records, { sid: 'sid-1', sub: SUB, iat: 2_000 })).toBe(true);
    expect(await endedAtHome(records, { sid: 'sid-2', sub: SUB, iat: 2_000 })).toBe(false);
    expect(revokeSession).not.toHaveBeenCalled();
  });

  it('signs the account out everywhere when only sub is named', async () => {
    const { service, records, revokeSession, record } = setup({ ...valid, sub: SUB });
    await service.receive('token');
    expect(revokeSession).toHaveBeenCalledTimes(2);
    expect(await endedAtHome(records, { sub: SUB, sid: 'any', iat: 999 })).toBe(true);
    expect(await endedAtHome(records, { sub: SUB, sid: 'any', iat: 1_001 })).toBe(false);
    // Without the subject or the time of issue the logout of the account says nothing about the token.
    expect(await endedAtHome(records, { sid: 'any', iat: 999 })).toBe(false);
    expect(await endedAtHome(records, { sub: SUB, sid: 'any' })).toBe(false);
    expect(record).toHaveBeenCalledWith('home_backchannel_logout', 'account-1', undefined, {
      scope: 'account',
    });
  });

  it('accepts a token once per jti and lets Home retry after a failed attempt', async () => {
    const { service, records } = setup({ ...valid, sid: 'sid-1' });
    await service.receive('token');
    await expect(service.receive('token')).rejects.toMatchObject({ error: 'invalid_request' });
    records.store.clear();
    const failing = setup({ ...valid, sub: SUB });
    failing.revokeSession.mockRejectedValueOnce(new Error('database down'));
    await expect(failing.service.receive('token')).rejects.toThrow('database down');
    await expect(failing.service.receive('token')).resolves.toBeUndefined();
  });

  it('refuses a token that does not verify, has no event, carries a nonce or names no session', async () => {
    await expect(setup(new Error('bad signature')).service.receive('t')).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      setup({ ...valid, events: {}, sid: 's' }).service.receive('t'),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      setup({ ...valid, nonce: 'n', sid: 's' }).service.receive('t'),
    ).rejects.toMatchObject({ status: 400 });
    await expect(setup({ ...valid }).service.receive('t')).rejects.toMatchObject({ status: 400 });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
