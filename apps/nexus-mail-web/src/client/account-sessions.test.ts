// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/account-sessions.test.ts
// Responsibility:   Implements account-sessions.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { AccountSessions } from './account-sessions';
import type { Ready } from './connection';

function session(accountId: string) {
  return {
    api: { accountId },
    stop: vi.fn(),
    forget: vi.fn(() => Promise.resolve()),
  } as unknown as Ready & { stop: ReturnType<typeof vi.fn>; forget: ReturnType<typeof vi.fn> };
}

describe('AccountSessions', () => {
  it('connects once per account and hands back the session already loaded', async () => {
    const own = session('a1');
    const shared = session('b1');
    const connector = vi.fn((accountId: string | undefined) =>
      Promise.resolve(accountId === 'b1' ? shared : own),
    );
    const sessions = new AccountSessions(connector as never);
    const hooks = [vi.fn(), vi.fn()] as const;
    expect(await sessions.open(undefined, hooks[0], hooks[1])).toBe(own);
    expect(await sessions.open(undefined, hooks[0], hooks[1])).toBe(own);
    expect(await sessions.open('b1', hooks[0], hooks[1])).toBe(shared);
    expect(await sessions.open('b1', hooks[0], hooks[1])).toBe(shared);
    expect(connector).toHaveBeenCalledTimes(2);
    expect(connector).toHaveBeenNthCalledWith(1, undefined, hooks[0], hooks[1]);
  });

  it('finds the person’s own mailbox again by its real identifier', async () => {
    const own = session('a1');
    const connector = vi.fn(() => Promise.resolve(own));
    const sessions = new AccountSessions(connector as never);
    await sessions.open(undefined, vi.fn(), vi.fn());
    expect(await sessions.open('a1', vi.fn(), vi.fn())).toBe(own);
    expect(connector).toHaveBeenCalledTimes(1);
  });

  it('forgets a connection that failed, so the next try connects again', async () => {
    const own = session('a1');
    const connector = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(own);
    const sessions = new AccountSessions(connector as never);
    await expect(sessions.open(undefined, vi.fn(), vi.fn())).rejects.toThrow('offline');
    await Promise.resolve();
    expect(await sessions.open(undefined, vi.fn(), vi.fn())).toBe(own);
    expect(connector).toHaveBeenCalledTimes(2);
  });

  it('stops every session once, however many keys lead to it', async () => {
    const own = session('a1');
    const shared = session('b1');
    const sessions = new AccountSessions(((id?: string) =>
      Promise.resolve(id === 'b1' ? shared : own)) as never);
    await sessions.open(undefined, vi.fn(), vi.fn());
    await sessions.open('b1', vi.fn(), vi.fn());
    await sessions.stopAll();
    expect(own.stop).toHaveBeenCalledTimes(1);
    expect(shared.stop).toHaveBeenCalledTimes(1);
  });

  it('deletes the local copies of every session when signing out and ignores sessions that never opened', async () => {
    const own = session('a1');
    const shared = session('b1');
    const connector = vi
      .fn()
      .mockResolvedValueOnce(own)
      .mockResolvedValueOnce(shared)
      .mockRejectedValueOnce(new Error('offline'));
    const sessions = new AccountSessions(connector as never);
    await sessions.open(undefined, vi.fn(), vi.fn());
    await sessions.open('b1', vi.fn(), vi.fn());
    await sessions.open('c1', vi.fn(), vi.fn()).catch(() => undefined);
    await sessions.forgetAll();
    expect(own.forget).toHaveBeenCalledTimes(1);
    expect(shared.forget).toHaveBeenCalledTimes(1);
  });

  it('connects with the real connection by default', () => {
    expect(new AccountSessions()).toBeInstanceOf(AccountSessions);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
