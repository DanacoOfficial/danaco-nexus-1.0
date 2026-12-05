// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/vault.ts
// Responsibility:   Implements vault.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CryptoError } from './types.js';

/**
 * Protection of a secret key on the device (ADR-0096). A secret is sealed twice: first with the passphrase of the
 * person (`sealWithPassphrase`), then with a key of the device that sits in the system key store (Keychain, Credential
 * Manager, Secret Service, Android Keystore). Reading the app storage alone yields nothing usable.
 */

export interface KeyVault {
  /** Seals a text with the key of the device. */
  seal: (plain: string) => Promise<string>;
  open: (sealed: string) => Promise<string>;
}

/** Where the key of the device lives: the system key store of the platform. */
export interface DeviceKeySource {
  load: () => Promise<string | null>;
  save: (value: string) => Promise<void>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function aesKey(raw: Uint8Array, usage: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', false, usage);
}

async function encrypt(key: CryptoKey, plain: string): Promise<{ iv: string; data: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(plain)));
  return { iv: toBase64(iv), data: toBase64(data) };
}

async function decrypt(key: CryptoKey, sealed: { iv: string; data: string }): Promise<string> {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(sealed.iv) as BufferSource },
    key,
    fromBase64(sealed.data) as BufferSource,
  );
  return decoder.decode(plain);
}

/** A vault whose key is a random 256-bit key kept in the key store of the platform (made on first use). */
export function deviceVault(source: DeviceKeySource): KeyVault {
  let cached: Promise<CryptoKey> | null = null;
  const key = (): Promise<CryptoKey> => {
    cached ??= (async () => {
      let stored = await source.load();
      if (!stored) {
        stored = toBase64(crypto.getRandomValues(new Uint8Array(32)));
        await source.save(stored);
      }
      return aesKey(fromBase64(stored), ['encrypt', 'decrypt']);
    })();
    // A key store that did not answer (locked, busy) must not poison the vault until the app restarts.
    cached.catch(() => {
      cached = null;
    });
    return cached;
  };
  return {
    seal: async (plain) => JSON.stringify(await encrypt(await key(), plain)),
    open: async (sealed) => {
      try {
        return await decrypt(await key(), JSON.parse(sealed) as { iv: string; data: string });
      } catch {
        throw new CryptoError('damaged');
      }
    },
  };
}

const PBKDF2_ITERATIONS = 600_000;

async function derive(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  // Composed and decomposed letters (ń) are the same passphrase on every keyboard.
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase.normalize('NFKC')), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** A text sealed with a passphrase (PBKDF2-SHA-256, AES-256-GCM); used for S/MIME keys, which have no armor of their own. */
export async function sealWithPassphrase(plain: string, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const sealed = await encrypt(await derive(passphrase, salt, PBKDF2_ITERATIONS), plain);
  return JSON.stringify({ v: 1, i: PBKDF2_ITERATIONS, salt: toBase64(salt), ...sealed });
}

export async function openWithPassphrase(sealed: string, passphrase: string): Promise<string> {
  let parsed: { i: number; salt: string; iv: string; data: string };
  try {
    parsed = JSON.parse(sealed) as typeof parsed;
  } catch {
    throw new CryptoError('damaged');
  }
  // A sealed text that asks for fewer iterations than we write would let a changed copy weaken the key derivation.
  if (typeof parsed.i !== 'number' || !Number.isFinite(parsed.i) || parsed.i < PBKDF2_ITERATIONS) {
    throw new CryptoError('damaged');
  }
  try {
    return await decrypt(await derive(passphrase, fromBase64(parsed.salt), parsed.i), parsed);
  } catch {
    throw new CryptoError('wrong-passphrase');
  }
}

/** A vault for tests and for platforms that have not wired a key store: nothing is sealed (the secret stays as it is). */
export const openVault: KeyVault = {
  seal: (plain) => Promise.resolve(plain),
  open: (sealed) => Promise.resolve(sealed),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
