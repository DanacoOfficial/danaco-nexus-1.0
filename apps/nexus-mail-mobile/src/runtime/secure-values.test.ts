// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/secure-values.test.ts
// Responsibility:   Implements secure-values.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({
  values: new Map<string, string>(),
  getItemAsync: vi.fn((key: string) => Promise.resolve(store.values.get(key) ?? null)),
  setItemAsync: vi.fn((key: string, value: string) => {
    store.values.set(key, value);
    return Promise.resolve();
  }),
  deleteItemAsync: vi.fn((key: string) => {
    store.values.delete(key);
    return Promise.resolve();
  }),
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'after-first-unlock',
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked',
}));
vi.mock('expo-secure-store', () => store);

const { chunkedSecureStore, deleteLocalKey, deviceKeySource, joinPieces, localKeySource, splitPieces } = await import('./secure-values');

beforeEach(() => {
  store.values.clear();
  vi.clearAllMocks();
});

describe('pieces', () => {
  it('splits a text into pieces of the given size and joins them back', () => {
    expect(splitPieces('abcdefg', 3)).toEqual(['abc', 'def', 'g']);
    expect(joinPieces(splitPieces('abcdefg', 3))).toBe('abcdefg');
    expect(splitPieces('')).toEqual(['']);
    expect(splitPieces('x'.repeat(1800)).length).toBe(1);
    expect(splitPieces('x'.repeat(1801)).map((piece) => piece.length)).toEqual([1800, 1]);
  });
});

describe('secure store for long values', () => {
  const longValue = 'T'.repeat(4000);

  it('keeps a long value in pieces and reads it back whole', async () => {
    const secure = chunkedSecureStore(store);
    await secure.setItemAsync('tokens', longValue);
    expect(store.values.get('tokens.pieces')).toBe('3');
    expect(store.values.get('tokens.0')).toHaveLength(1800);
    expect(store.values.has('tokens')).toBe(false);
    expect(await secure.getItemAsync('tokens')).toBe(longValue);
  });

  it('keeps every value on this device and readable after the first unlock', async () => {
    await chunkedSecureStore(store).setItemAsync('tokens', 'short');
    for (const call of store.setItemAsync.mock.calls as unknown as [string, string, { keychainAccessible: string }][])
      expect(call[2].keychainAccessible).toBe('after-first-unlock');
  });

  it('reads a value stored in one piece by an older version of the app', async () => {
    store.values.set('tokens', 'plain');
    expect(await chunkedSecureStore(store).getItemAsync('tokens')).toBe('plain');
    expect(await chunkedSecureStore(store).getItemAsync('missing')).toBeNull();
  });

  it('reports a value with a missing piece as absent and a damaged piece count as no pieces', async () => {
    const secure = chunkedSecureStore(store);
    await secure.setItemAsync('tokens', longValue);
    store.values.delete('tokens.1');
    expect(await secure.getItemAsync('tokens')).toBeNull();
    store.values.set('broken.pieces', 'many');
    store.values.set('broken', 'fallback');
    expect(await secure.getItemAsync('broken')).toBe('fallback');
  });

  it('removes the pieces that a shorter value no longer needs', async () => {
    const secure = chunkedSecureStore(store);
    await secure.setItemAsync('tokens', longValue);
    await secure.setItemAsync('tokens', 'short');
    expect(store.values.get('tokens.pieces')).toBe('1');
    expect(store.values.has('tokens.1')).toBe(false);
    expect(store.values.has('tokens.2')).toBe(false);
    expect(await secure.getItemAsync('tokens')).toBe('short');
  });

  it('deletes all pieces and the count', async () => {
    const secure = chunkedSecureStore(store);
    await secure.setItemAsync('tokens', longValue);
    await secure.deleteItemAsync('tokens');
    expect([...store.values.keys()]).toEqual([]);
    await expect(secure.deleteItemAsync('absent')).resolves.toBeUndefined();
  });

  it('uses the key store of the system when none is given', async () => {
    const secure = chunkedSecureStore();
    await secure.setItemAsync('k', 'v');
    expect(store.setItemAsync).toHaveBeenCalled();
  });
});

describe('keys of the device', () => {
  it('seals the secret keys with a key that is readable only while the phone is unlocked', async () => {
    await deviceKeySource.save('wrapped');
    expect(store.setItemAsync).toHaveBeenCalledWith('nexus-mail.key-wrap', 'wrapped', { keychainAccessible: 'when-unlocked' });
    expect(await deviceKeySource.load()).toBe('wrapped');
    expect(store.getItemAsync).toHaveBeenLastCalledWith('nexus-mail.key-wrap', { keychainAccessible: 'when-unlocked' });
  });

  it('seals the local copy with a key that background synchronisation can read after the first unlock', async () => {
    await localKeySource.save('local');
    expect(store.setItemAsync).toHaveBeenCalledWith('nexus-mail.local-key', 'local', { keychainAccessible: 'after-first-unlock' });
    expect(await localKeySource.load()).toBe('local');
  });

  it('deletes the key of the local copy at sign-out, also when the key store refuses', async () => {
    await localKeySource.save('local');
    await deleteLocalKey();
    expect(store.values.has('nexus-mail.local-key')).toBe(false);
    store.deleteItemAsync.mockRejectedValueOnce(new Error('locked'));
    await expect(deleteLocalKey()).resolves.toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
