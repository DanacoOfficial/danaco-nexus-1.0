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
