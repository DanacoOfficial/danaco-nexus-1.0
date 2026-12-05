// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/directory.ts
// Responsibility:   Implements directory.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { pgpAutocryptKeydata, pgpPublicBinary } from './pgp.js';
import { CryptoError } from './types.js';

/**
 * Finding and publishing OpenPGP keys: Autocrypt headers (Autocrypt Level 1) and the Web Key Directory (WKD,
 * draft-koch-openpgp-webkey-service) read directly, and our own publication through the control plane (ADR-0078,
 * `PUT /v1/me/openpgp-keys/{address}`).
 */

const ZBASE32 = 'ybndrfg8ejkmcpqxot1uwisza345h769';

/** z-base-32 of bytes, the encoding of the file name in a key directory. */
export function zBase32(bytes: Uint8Array): string {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ZBASE32.charAt((buffer >>> (bits - 5)) & 31);
      bits -= 5;
    }
    buffer &= (1 << bits) - 1;
  }
  if (bits > 0) out += ZBASE32.charAt((buffer << (5 - bits)) & 31);
  return out;
}

/** The file name of a key in the directory: z-base-32 of the SHA-1 of the lower-case local part. */
export async function wkdName(local: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(local.toLowerCase()));
  return zBase32(new Uint8Array(digest));
}

/** The two places a key of an address can be (advanced method first, then direct), as addresses. */
export async function wkdAddresses(email: string): Promise<string[]> {
  const at = email.lastIndexOf('@');
  if (at <= 0) throw new CryptoError('directory', ['address']);
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  const name = await wkdName(local);
  const query = `?l=${encodeURIComponent(local)}`;
  return [
    `https://openpgpkey.${domain}/.well-known/openpgpkey/${domain}/hu/${name}${query}`,
    `https://${domain}/.well-known/openpgpkey/hu/${name}${query}`,
  ];
}

/** The binary key a directory serves for an address; null when neither method has one. */
export async function lookupWkd(email: string, fetchImpl: typeof fetch = (input, init) => fetch(input, init)): Promise<Uint8Array | null> {
  for (const address of await wkdAddresses(email)) {
    try {
      const response = await fetchImpl(address, { redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      // A key starts with a packet header: the high bit is set (an armored text or an HTML error page is not a key).
      if (bytes.length > 0 && ((bytes[0] ?? 0) & 0x80) !== 0) return bytes;
    } catch {
      // The method is not served there; the next one is tried.
    }
  }
  return null;
}

/** Value of an `Autocrypt` header for a key: the address, the preference and the minimal public key. */
export async function autocryptHeader(address: string, publicKey: string): Promise<string> {
  const keydata = (await pgpAutocryptKeydata(publicKey)).match(/.{1,72}/g)?.join('\r\n ') ?? '';
  return `addr=${address}; prefer-encrypt=mutual; keydata=${keydata}`;
}

export interface AutocryptKey {
  addr: string;
  preferEncrypt: 'mutual' | 'nopreference';
  /** Binary public key. */
  key: Uint8Array;
}

/** The key offered by an `Autocrypt` header; null when the header is damaged or for another address than `from`. */
export function parseAutocrypt(header: string | null | undefined, from: string): AutocryptKey | null {
  if (!header) return null;
  const attributes = new Map<string, string>();
  for (const piece of header.replace(/\r?\n[ \t]/g, '').split(';')) {
    const equals = piece.indexOf('=');
    if (equals < 0) continue;
    attributes.set(piece.slice(0, equals).trim().toLowerCase(), piece.slice(equals + 1).trim());
  }
  const addr = attributes.get('addr')?.toLowerCase();
  const keydata = attributes.get('keydata');
  if (!addr || !keydata || addr !== from.toLowerCase()) return null;
  // Attributes whose name does not start with an underscore are critical: one we do not know voids the header.
  const known = new Set(['addr', 'prefer-encrypt', 'keydata']);
  for (const name of attributes.keys()) if (!name.startsWith('_') && !known.has(name)) return null;
  try {
    const binary = atob(keydata.replace(/\s+/g, ''));
    const key = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) key[index] = binary.charCodeAt(index);
    return { addr, preferEncrypt: attributes.get('prefer-encrypt') === 'mutual' ? 'mutual' : 'nopreference', key };
  } catch {
    return null;
  }
}

/** Publishes and withdraws the keys of the person in the key directory of the server. */
export class KeyDirectoryClient {
  constructor(
    private readonly endpoint: {
      /** `…/v1/me/openpgp-keys` of the control plane. */
      url: string;
      /** Home token of the person; null from the callback when they have to sign in again. Null source: the BFF holds the session. */
      token: (() => Promise<string | null>) | null;
      fetch?: typeof fetch;
      headers?: Readonly<Record<string, string>>;
    },
  ) {}

  private async call(method: string, address: string, body?: unknown): Promise<Response> {
    const token = this.endpoint.token ? await this.endpoint.token() : undefined;
    if (token === null) throw new CryptoError('directory', ['signed-out']);
    const run = this.endpoint.fetch ?? ((input, init) => fetch(input, init));
    const response = await run(`${this.endpoint.url.replace(/\/+$/, '')}/${encodeURIComponent(address)}`, {
      method,
      headers: {
        accept: 'application/json',
        ...(this.endpoint.headers ?? {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new CryptoError('directory', [String(response.status)]);
    return response;
  }

  /** Publishes the binary public key of an address of the person. */
  async publish(address: string, publicKey: string): Promise<void> {
    const binary = await pgpPublicBinary(publicKey);
    let text = '';
    for (const byte of binary) text += String.fromCharCode(byte);
    await this.call('PUT', address, { key: btoa(text) });
  }

  async withdraw(address: string): Promise<void> {
    await this.call('DELETE', address);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
