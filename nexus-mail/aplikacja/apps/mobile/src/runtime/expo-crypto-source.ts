import * as Crypto from 'expo-crypto';
import type { CryptoSource } from '@nexus-mail/client-core';

/** Randomness and SHA-256 for PKCE from `expo-crypto`: Hermes has no WebCrypto. */
export const expoCryptoSource: CryptoSource = {
  randomBytes: (length) => Crypto.getRandomBytes(length),
  sha256: async (data) =>
    new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data as unknown as ArrayBuffer)),
};
