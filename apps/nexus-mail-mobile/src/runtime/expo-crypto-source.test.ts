// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/expo-crypto-source.test.ts
// Responsibility:   Implements expo-crypto-source.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';

const expoCrypto = vi.hoisted(() => ({
  getRandomBytes: vi.fn((length: number) => new Uint8Array(length).fill(7)),
  digest: vi.fn((_algorithm: string, data: ArrayBuffer) => Promise.resolve(new Uint8Array(data).map((byte) => byte + 1).buffer)),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));
vi.mock('expo-crypto', () => expoCrypto);

const { expoCryptoSource } = await import('./expo-crypto-source');

describe('randomness and hashing for PKCE', () => {
  it('draws the requested number of random bytes', () => {
    expect(expoCryptoSource.randomBytes(4)).toEqual(new Uint8Array([7, 7, 7, 7]));
    expect(expoCrypto.getRandomBytes).toHaveBeenCalledWith(4);
  });

  it('hashes with SHA-256 and returns the digest as bytes', async () => {
    const digest = await expoCryptoSource.sha256(new Uint8Array([1, 2, 3]));
    expect(digest).toEqual(new Uint8Array([2, 3, 4]));
    expect(expoCrypto.digest).toHaveBeenCalledWith('SHA-256', new Uint8Array([1, 2, 3]));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
