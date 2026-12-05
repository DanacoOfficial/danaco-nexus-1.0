// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/src/crypto.ts
// Responsibility:   Implements crypto.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

/**
 * Envelope encryption for sensitive columns (TOTP secrets, provider API keys, SSO configuration).
 * AES-256-GCM with a random 96-bit IV; the associated data binds a ciphertext to its row so a
 * value copied to another row or column fails authentication. Ciphertexts carry the key id so
 * the key-encryption key can be rotated: new writes use the current key, old ones stay readable.
 *
 * Layout: version(1) | keyIdLength(1) | keyId | iv(12) | tag(16) | ciphertext
 */
const VERSION = 1;

export interface KeyringKey {
  id: string;
  key: Buffer;
}

export class Keyring {
  private readonly keys: Map<string, Buffer>;

  constructor(
    private readonly current: KeyringKey,
    previous: KeyringKey[] = [],
  ) {
    for (const k of [current, ...previous]) {
      if (k.key.length !== 32) throw new Error(`Key ${k.id} must be 32 bytes`);
      if (Buffer.byteLength(k.id) > 255) throw new Error('Key id too long');
    }
    this.keys = new Map([current, ...previous].map((k) => [k.id, k.key]));
  }

  /** Keyring from `id:base64` specs, for example DANACO_NEXUS_1_KEK="2026-09:…" and DANACO_NEXUS_1_KEK_PREVIOUS="2026-06:…". */
  static fromSpecs(current: string, previous: string[] = []): Keyring {
    const parse = (spec: string): KeyringKey => {
      const separator = spec.indexOf(':');
      if (separator <= 0) throw new Error('Key spec must be "<id>:<base64 key>"');
      return {
        id: spec.slice(0, separator),
        key: Buffer.from(spec.slice(separator + 1), 'base64'),
      };
    };
    return new Keyring(parse(current), previous.map(parse));
  }

  encrypt(plaintext: Buffer | string, associatedData: string): Buffer {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.current.key, iv);
    cipher.setAAD(Buffer.from(associatedData));
    const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const keyId = Buffer.from(this.current.id);
    return Buffer.concat([
      Buffer.from([VERSION, keyId.length]),
      keyId,
      iv,
      cipher.getAuthTag(),
      body,
    ]);
  }

  decrypt(envelope: Buffer, associatedData: string): Buffer {
    if (envelope.length < 2 || envelope[0] !== VERSION)
      throw new Error('Unsupported ciphertext version');
    const keyIdLength = envelope[1]!;
    const keyId = envelope.subarray(2, 2 + keyIdLength).toString();
    const key = this.keys.get(keyId);
    if (!key) throw new Error(`Unknown key id ${keyId}`);
    const offset = 2 + keyIdLength;
    const iv = envelope.subarray(offset, offset + 12);
    const tag = envelope.subarray(offset + 12, offset + 28);
    // A fixed tag length: a truncated envelope must not verify with a shorter, weaker tag.
    const decipher = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    decipher.setAAD(Buffer.from(associatedData));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(envelope.subarray(offset + 28)), decipher.final()]);
  }

  decryptString(envelope: Buffer, associatedData: string): string {
    return this.decrypt(envelope, associatedData).toString('utf8');
  }

  /** Whether the envelope was written with an older key and should be re-encrypted. */
  needsRotation(envelope: Buffer): boolean {
    const keyIdLength = envelope[1]!;
    return envelope.subarray(2, 2 + keyIdLength).toString() !== this.current.id;
  }
}

export function sha256(value: string | Buffer): Buffer {
  return createHash('sha256').update(value).digest();
}

/** URL-safe random token with 256 bits of entropy. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function constantTimeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
