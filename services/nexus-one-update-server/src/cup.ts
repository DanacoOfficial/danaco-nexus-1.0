// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/src/cup.ts
// Responsibility:   Implements cup.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHash, sign, type KeyObject } from 'node:crypto';

/**
 * Client Update Protocol (CUP) ECDSA signing, as verified by
 * components/client_update_protocol/cup.cc of the pinned Chromium:
 *   inner = SHA256( SHA256(request) | SHA256(response) | "<keyid>:<nonce>" )
 *   proof = ECDSA-P256-SHA256(inner) as DER hex, followed by ":" and SHA256(request) hex.
 */

export interface CupKey {
  /** Key version the client sends in cup2key (decimal for ECDSA keys). */
  version: number;
  privateKey: KeyObject;
}

export interface CupParams {
  keyId: string;
  nonce: string;
  /** "<keyid>:<nonce>" exactly as sent, part of the signed message. */
  cup2key: string;
}

/** Parses the cup2key query value; undefined when absent or malformed. */
export function parseCup2Key(value: string | undefined): CupParams | undefined {
  if (!value) return undefined;
  const match = /^(\d{1,9}):([A-Za-z0-9_-]{1,128})$/.exec(value);
  if (!match) return undefined;
  return { keyId: match[1]!, nonce: match[2]!, cup2key: value };
}

const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest();

export class CupSigner {
  private readonly keys: Map<string, KeyObject>;

  constructor(keys: readonly CupKey[]) {
    for (const key of keys) {
      if (key.privateKey.asymmetricKeyType !== 'ec' || key.privateKey.type !== 'private') {
        throw new Error(`CUP key ${key.version} is not an EC private key`);
      }
      const curve = key.privateKey.asymmetricKeyDetails?.namedCurve;
      if (curve !== 'prime256v1') throw new Error(`CUP key ${key.version} is not P-256`);
    }
    this.keys = new Map(keys.map((key) => [String(key.version), key.privateKey]));
  }

  has(keyId: string): boolean {
    return this.keys.has(keyId);
  }

  /** Value of the X-Cup-Server-Proof header for one request/response pair. */
  proof(params: CupParams, requestBody: Uint8Array, responseBody: Uint8Array | string): string {
    const key = this.keys.get(params.keyId);
    if (!key) throw new Error(`Unknown CUP key ${params.keyId}`);
    const requestHash = sha256(requestBody);
    const inner = createHash('sha256')
      .update(requestHash)
      .update(sha256(responseBody))
      .update(params.cup2key)
      .digest();
    const signature = sign('sha256', inner, { key, dsaEncoding: 'der' });
    return `${signature.toString('hex')}:${requestHash.toString('hex')}`;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
