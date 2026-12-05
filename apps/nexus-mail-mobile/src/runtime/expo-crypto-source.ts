// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/expo-crypto-source.ts
// Responsibility:   Implements expo-crypto-source.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as Crypto from 'expo-crypto';
import type { CryptoSource } from '@nexus-mail/client-core';

/** Randomness and SHA-256 for PKCE from `expo-crypto`: Hermes has no WebCrypto. */
export const expoCryptoSource: CryptoSource = {
  randomBytes: (length) => Crypto.getRandomBytes(length),
  sha256: async (data) =>
    new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data as unknown as ArrayBuffer)),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
