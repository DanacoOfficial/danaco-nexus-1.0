// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/secure-values.ts
// Responsibility:   Implements secure-values.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as SecureStore from 'expo-secure-store';
import type { SecureStore as TokenStore } from '@nexus-mail/client-core';

/**
 * How the app uses the system key store (Keychain, Android Keystore): every value stays on this device (it is not
 * restored from a backup onto another one) and is readable after the first unlock, so a background sync can renew
 * the tokens while the phone is locked.
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** The key store accepts values of about 2 KB on some systems; longer values are kept in numbered pieces. */
const PIECE = 1800;
const COUNT = '.pieces';

/** Splits a text into pieces the key store takes; the inverse of `joinPieces`. */
export function splitPieces(value: string, size = PIECE): string[] {
  const pieces: string[] = [];
  for (let at = 0; at < value.length; at += size) pieces.push(value.slice(at, at + size));
  return pieces.length > 0 ? pieces : [''];
}

export function joinPieces(pieces: readonly string[]): string {
  return pieces.join('');
}

/** A secure store whose values may be longer than the key store takes (tokens of a provider can be). */
export function chunkedSecureStore(
  backing: Pick<typeof SecureStore, 'getItemAsync' | 'setItemAsync' | 'deleteItemAsync'> = SecureStore,
): TokenStore {
  const readCount = async (key: string): Promise<number> => {
    const raw = await backing.getItemAsync(key + COUNT, OPTIONS);
    return raw === null ? 0 : Number.parseInt(raw, 10) || 0;
  };
  return {
    getItemAsync: async (key) => {
      const count = await readCount(key);
      if (count === 0) return backing.getItemAsync(key, OPTIONS);
      const pieces: string[] = [];
      for (let index = 0; index < count; index += 1) {
        const piece = await backing.getItemAsync(`${key}.${String(index)}`, OPTIONS);
        if (piece === null) return null;
        pieces.push(piece);
      }
      return joinPieces(pieces);
    },
    setItemAsync: async (key, value) => {
      const previous = await readCount(key);
      const pieces = splitPieces(value);
      for (const [index, piece] of pieces.entries()) await backing.setItemAsync(`${key}.${String(index)}`, piece, OPTIONS);
      await backing.setItemAsync(key + COUNT, String(pieces.length), OPTIONS);
      for (let index = pieces.length; index < previous; index += 1)
        await backing.deleteItemAsync(`${key}.${String(index)}`, OPTIONS);
      await backing.deleteItemAsync(key, OPTIONS);
    },
    deleteItemAsync: async (key) => {
      const count = await readCount(key);
      for (let index = 0; index < count; index += 1) await backing.deleteItemAsync(`${key}.${String(index)}`, OPTIONS);
      await backing.deleteItemAsync(key + COUNT, OPTIONS);
      await backing.deleteItemAsync(key, OPTIONS);
    },
  };
}

/** The key of this device that seals the secret keys of the person (`deviceVault` makes it on first use). */
export const deviceKeySource = {
  load: () => SecureStore.getItemAsync('nexus-mail.key-wrap', { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  save: (value: string) =>
    SecureStore.setItemAsync('nexus-mail.key-wrap', value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
};

/**
 * The key that seals the local copy of the mailbox at rest (ADR-0099). It is readable after the first unlock, so a
 * background synchronisation can open the copy while the phone is locked, and it never leaves this device.
 */
const LOCAL_KEY = 'nexus-mail.local-key';
const LOCAL_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const localKeySource = {
  load: () => SecureStore.getItemAsync(LOCAL_KEY, LOCAL_OPTIONS),
  save: (value: string) => SecureStore.setItemAsync(LOCAL_KEY, value, LOCAL_OPTIONS),
};

/** Deletes the key of the local copy at sign-out: what is left of the copy cannot be read any more. */
export function deleteLocalKey(): Promise<void> {
  return SecureStore.deleteItemAsync(LOCAL_KEY, LOCAL_OPTIONS).catch(() => undefined);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
