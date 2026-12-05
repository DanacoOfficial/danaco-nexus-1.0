// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/session.test.ts
// Responsibility:   Implements session.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { expiresAt, Session, type SecureStore, type Tokens } from './session.js';

function memoryStore(): SecureStore & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItemAsync: (key) => Promise.resolve(items.get(key) ?? null),
    setItemAsync: (key, value) => {
      items.set(key, value);
      return Promise.resolve();
    },
    deleteItemAsync: (key) => {
      items.delete(key);
      return Promise.resolve();
    },
  };
}

const NOW = 1_000_000;

describe('Session', () => {
  it('has no token before sign-in', async () => {
    const session = new Session(memoryStore(), vi.fn(), () => NOW);
    expect(await session.accessToken()).toBeNull();
  });

  it('returns a saved token that is still valid', async () => {
    const refresh = vi.fn();
    const session = new Session(memoryStore(), refresh, () => NOW);
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW + 600_000 });
    expect(await session.accessToken()).toBe('a1');
    expect(refresh).not.toHaveBeenCalled();
  });

  it('renews a token close to expiry and keeps the old refresh token when none is returned', async () => {
    const store = memoryStore();
    const refresh = vi
      .fn()
      .mockResolvedValue({ accessToken: 'a2', expiresAt: NOW + 600_000 } satisfies Tokens);
    const session = new Session(store, refresh, () => NOW);
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW + 30_000 });
    expect(await session.accessToken()).toBe('a2');
    expect(refresh).toHaveBeenCalledWith('r1');
    expect(JSON.parse(store.items.get('nexus-mail.tokens') ?? '{}')).toMatchObject({
      accessToken: 'a2',
      refreshToken: 'r1',
    });
  });

  it('renews a valid token on demand after the server rejected it', async () => {
    const refresh = vi.fn().mockResolvedValue({ accessToken: 'a2', expiresAt: NOW + 600_000 });
    const session = new Session(memoryStore(), refresh, () => NOW);
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW + 600_000 });
    expect(await session.accessToken(true)).toBe('a2');
  });

  it('shares one renewal between parallel callers, so a rotated refresh token is used once', async () => {
    let finish: (tokens: Tokens) => void = () => undefined;
    const refresh = vi.fn(
      () =>
        new Promise<Tokens>((resolve) => {
          finish = resolve;
        }),
    );
    const session = new Session(memoryStore(), refresh, () => NOW);
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW });
    const first = session.accessToken();
    const second = session.accessToken();
    const forced = session.accessToken(true);
    await vi.waitFor(() => {
      expect(refresh).toHaveBeenCalledTimes(1);
    });
    finish({ accessToken: 'a2', refreshToken: 'r2', expiresAt: NOW + 600_000 });
    expect(await Promise.all([first, second, forced])).toEqual(['a2', 'a2', 'a2']);
    expect(refresh).toHaveBeenCalledTimes(1);
    // After the renewal, a new one is possible again.
    const again = session.accessToken(true);
    await vi.waitFor(() => {
      expect(refresh).toHaveBeenCalledTimes(2);
    });
    finish({ accessToken: 'a3', refreshToken: 'r3', expiresAt: NOW + 600_000 });
    expect(await again).toBe('a3');
  });

  it('stores a rotated refresh token', async () => {
    const store = memoryStore();
    const refresh = vi
      .fn()
      .mockResolvedValue({ accessToken: 'a2', refreshToken: 'r2', expiresAt: NOW + 600_000 });
    const session = new Session(store, refresh, () => NOW);
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW });
    await session.accessToken();
    expect(JSON.parse(store.items.get('nexus-mail.tokens') ?? '{}')).toMatchObject({ refreshToken: 'r2' });
  });

  it('signs out when the token expired without a refresh token', async () => {
    const store = memoryStore();
    const session = new Session(store, vi.fn(), () => NOW);
    await session.save({ accessToken: 'a1', expiresAt: NOW });
    expect(await session.accessToken()).toBeNull();
    expect(store.items.size).toBe(0);
  });

  it('signs out when the refresh is rejected', async () => {
    const store = memoryStore();
    const session = new Session(store, vi.fn().mockRejectedValue(new Error('invalid_grant')), () => NOW);
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW });
    expect(await session.accessToken()).toBeNull();
    expect(store.items.size).toBe(0);
  });

  it('keeps the session when the token endpoint cannot be reached', async () => {
    const store = memoryStore();
    const offline = vi.fn().mockRejectedValue(new TypeError('Network request failed'));
    const session = new Session(store, offline, () => NOW);
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW });
    await expect(session.accessToken()).rejects.toBeInstanceOf(JmapNetworkError);
    expect(store.items.size).toBe(1);
  });

  it('uses the system clock by default', async () => {
    const session = new Session(memoryStore(), vi.fn());
    await session.save({ accessToken: 'a1', expiresAt: Date.now() + 600_000 });
    expect(await session.accessToken()).toBe('a1');
  });
});

describe('expiresAt', () => {
  it('adds the reported lifetime or five minutes', () => {
    expect(expiresAt(NOW, 3600)).toBe(NOW + 3_600_000);
    expect(expiresAt(NOW, undefined)).toBe(NOW + 300_000);
  });

  it('signs out locally and ends the device session at Nexus Home when asked', async () => {
    const store = memoryStore();
    const session = new Session(store, vi.fn(), () => NOW);
    await session.save({ accessToken: 'a', refreshToken: 'r1', expiresAt: NOW + 600_000 });
    const revoke = vi.fn().mockRejectedValue(new Error('offline'));
    await session.signOut(revoke);
    expect(revoke).toHaveBeenCalledWith('r1');
    expect(store.items.size).toBe(0);
    const unused = vi.fn();
    await session.save({ accessToken: 'a', expiresAt: NOW + 600_000 });
    await session.signOut(unused);
    await session.signOut();
    expect(unused).not.toHaveBeenCalled();
  });
});

describe('Session shared between windows', () => {
  /** A lock that lets one renewal at a time through, as Web Locks do for the windows of the desktop app. */
  function serialLock() {
    let tail: Promise<unknown> = Promise.resolve();
    return <T>(work: () => Promise<T>): Promise<T> => {
      const run = tail.then(work, work);
      tail = run.catch(() => undefined);
      return run;
    };
  }

  it('does not spend the refresh token again when another window renewed an expired token', async () => {
    const store = memoryStore();
    const lock = serialLock();
    const refresh = vi
      .fn()
      .mockResolvedValue({ accessToken: 'a2', refreshToken: 'r2', expiresAt: NOW + 600_000 });
    const first = new Session(store, refresh, () => NOW, lock);
    const second = new Session(store, refresh, () => NOW, lock);
    await first.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW + 1_000 });
    expect(await Promise.all([first.accessToken(), second.accessToken()])).toEqual(['a2', 'a2']);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('takes the token another window renewed after the server rejected the old one', async () => {
    const store = memoryStore();
    const lock = serialLock();
    const refresh = vi
      .fn()
      .mockResolvedValue({ accessToken: 'a2', refreshToken: 'r2', expiresAt: NOW + 600_000 });
    const first = new Session(store, refresh, () => NOW, lock);
    const second = new Session(store, refresh, () => NOW, lock);
    await first.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW + 600_000 });
    expect(await first.accessToken()).toBe('a1');
    expect(await second.accessToken()).toBe('a1');
    expect(await Promise.all([first.accessToken(true), second.accessToken(true)])).toEqual(['a2', 'a2']);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('still renews when the stored token is the one the server rejected', async () => {
    const refresh = vi.fn().mockResolvedValue({ accessToken: 'a2', expiresAt: NOW + 600_000 });
    const session = new Session(memoryStore(), refresh, () => NOW);
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW + 600_000 });
    await session.accessToken();
    expect(await session.accessToken(true)).toBe('a2');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('is signed out when the store was cleared while waiting for the lock', async () => {
    const store = memoryStore();
    const refresh = vi.fn();
    const session = new Session(
      store,
      refresh,
      () => NOW,
      async (work) => {
        store.items.clear();
        return work();
      },
    );
    await session.save({ accessToken: 'a1', refreshToken: 'r1', expiresAt: NOW + 1_000 });
    expect(await session.accessToken()).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
