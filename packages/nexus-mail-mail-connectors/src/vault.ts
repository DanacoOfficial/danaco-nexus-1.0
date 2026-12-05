// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/vault.ts
// Responsibility:   Implements vault.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VERSION = 'v1';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export class VaultError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultError';
  }
}

function encrypt(key: Buffer, aad: string, plaintext: Buffer): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

function decrypt(key: Buffer, aad: string, blob: Buffer): Buffer {
  if (blob.length < IV_BYTES + TAG_BYTES) throw new VaultError('sealed value is truncated');
  const decipher = createDecipheriv('aes-256-gcm', key, blob.subarray(0, IV_BYTES));
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(blob.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(blob.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]);
}

/**
 * Envelope encryption of external account credentials: a data key per account encrypts the secret,
 * the master key wraps the data key. Both layers are AES-256-GCM bound to the account identifier.
 * The first master key seals, any listed key opens, so rotation needs no downtime.
 */
export class CredentialVault {
  private readonly keys: Buffer[];
  private readonly current: Buffer;

  constructor(masterKeysBase64: readonly string[]) {
    const keys = masterKeysBase64.map((value) => Buffer.from(value, 'base64'));
    const [current] = keys;
    if (current === undefined || keys.some((key) => key.length !== KEY_BYTES)) {
      throw new VaultError('master keys must be 32 bytes, base64 encoded');
    }
    this.keys = keys;
    this.current = current;
  }

  seal(accountId: string, plaintext: string): string {
    const dataKey = randomBytes(KEY_BYTES);
    const wrapped = encrypt(this.current, `key:${accountId}`, dataKey);
    const body = encrypt(dataKey, `data:${accountId}`, Buffer.from(plaintext, 'utf8'));
    return [VERSION, wrapped.toString('base64url'), body.toString('base64url')].join('.');
  }

  open(accountId: string, sealed: string): string {
    const [version, wrapped, body, extra] = sealed.split('.');
    if (version !== VERSION || !wrapped || !body || extra !== undefined) {
      throw new VaultError('sealed value has an unknown format');
    }
    for (const key of this.keys) {
      let dataKey: Buffer;
      try {
        dataKey = decrypt(key, `key:${accountId}`, Buffer.from(wrapped, 'base64url'));
      } catch {
        continue;
      }
      try {
        return decrypt(dataKey, `data:${accountId}`, Buffer.from(body, 'base64url')).toString('utf8');
      } catch {
        throw new VaultError('sealed value does not match the account');
      }
    }
    throw new VaultError('no master key opens the sealed value');
  }

  /** True when the value was sealed with a key other than the current one and should be sealed again. */
  needsResealing(accountId: string, sealed: string): boolean {
    const wrapped = sealed.split('.')[1];
    if (!wrapped) return false;
    try {
      decrypt(this.current, `key:${accountId}`, Buffer.from(wrapped, 'base64url'));
      return false;
    } catch {
      return true;
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
