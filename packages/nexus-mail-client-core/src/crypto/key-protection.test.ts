// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/key-protection.test.ts
// Responsibility:   Implements key-protection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { CryptoError } from './types.js';
import { deviceVault, openVault, openWithPassphrase, sealWithPassphrase } from './vault.js';

function keyStore(initial: string | null = null) {
  let value = initial;
  return {
    load: vi.fn(() => Promise.resolve(value)),
    save: vi.fn((next: string) => {
      value = next;
      return Promise.resolve();
    }),
  };
}

describe('device vault', () => {
  it('makes a key on first use, keeps it in the key store and opens what it sealed', async () => {
    const store = keyStore();
    const vault = deviceVault(store);
    const sealed = await vault.seal('sekret ąę');
    expect(sealed).not.toContain('sekret');
    expect(store.save).toHaveBeenCalledTimes(1);
    expect(await vault.open(sealed)).toBe('sekret ąę');
    expect(store.load).toHaveBeenCalledTimes(1);
    // A second vault on the same store reads the saved key and opens the same text.
    const other = deviceVault(store);
    expect(await other.open(sealed)).toBe('sekret ąę');
    expect(store.save).toHaveBeenCalledTimes(1);
  });

  it('seals the same text differently every time', async () => {
    const vault = deviceVault(keyStore());
    expect(await vault.seal('x')).not.toBe(await vault.seal('x'));
  });

  it('calls a text sealed with another key, or not sealed at all, damaged', async () => {
    const sealed = await deviceVault(keyStore()).seal('x');
    const other = deviceVault(keyStore());
    await expect(other.open(sealed)).rejects.toMatchObject({ reason: 'damaged' });
    await expect(other.open('not json')).rejects.toBeInstanceOf(CryptoError);
  });

  it('tries the key store again after it failed to answer', async () => {
    const store = keyStore();
    store.load.mockRejectedValueOnce(new Error('locked'));
    const vault = deviceVault(store);
    await expect(vault.seal('x')).rejects.toThrow('locked');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await vault.open(await vault.seal('x'))).toBe('x');
  });
});

describe('sealing with a passphrase', () => {
  it('treats composed and decomposed letters as the same passphrase', async () => {
    const sealed = await sealWithPassphrase('tajne', 'zażółć-haslo');
    expect(await openWithPassphrase(sealed, 'zażółć-haslo')).toBe('tajne');
  });

  it('calls a text that is not a sealed record, or asks for too few iterations, damaged', async () => {
    await expect(openWithPassphrase('not json', 'x')).rejects.toMatchObject({ reason: 'damaged' });
    const sealed = JSON.parse(await sealWithPassphrase('tajne', 'haslo-haslo')) as Record<string, unknown>;
    for (const iterations of [undefined, 'many', Number.NaN, Number.POSITIVE_INFINITY, 599_999]) {
      const changed = JSON.stringify({ ...sealed, i: iterations });
      await expect(openWithPassphrase(changed, 'haslo-haslo')).rejects.toMatchObject({ reason: 'damaged' });
    }
  });

  it('names a wrong passphrase and a changed record', async () => {
    const sealed = await sealWithPassphrase('tajne', 'haslo-haslo');
    await expect(openWithPassphrase(sealed, 'inne-haslo')).rejects.toMatchObject({ reason: 'wrong-passphrase' });
    const changed = JSON.stringify({ ...(JSON.parse(sealed) as object), data: 'AAAA' });
    await expect(openWithPassphrase(changed, 'haslo-haslo')).rejects.toMatchObject({ reason: 'wrong-passphrase' });
  });
});

describe('open vault', () => {
  it('leaves the text as it is', async () => {
    expect(await openVault.seal('a')).toBe('a');
    expect(await openVault.open('a')).toBe('a');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
