// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/domains/dkim.ts
// Responsibility:   Implements dkim.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { generateKeyPairSync } from 'node:crypto';
import type { DkimAlgorithm, DkimKeyRow } from '../database/store.js';

export interface GeneratedDkimKey {
  algorithm: DkimAlgorithm;
  selector: string;
  privateKeyPem: string;
  publicKeyPem: string;
}

/** Selectors carry the generation month so a rotation never reuses a published name. */
export function selectorNames(now: Date, sequence: number): { rsa: string; ed25519: string } {
  const stamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const suffix = sequence > 0 ? `-${sequence}` : '';
  return { rsa: `nm${stamp}r${suffix}`, ed25519: `nm${stamp}e${suffix}` };
}

/** First sequence number whose selectors the domain has not used yet. */
export function nextSequence(now: Date, existing: readonly Pick<DkimKeyRow, 'selector'>[]): number {
  const used = new Set(existing.map((key) => key.selector));
  let sequence = 0;
  while (used.has(selectorNames(now, sequence).rsa)) sequence += 1;
  return sequence;
}

/**
 * Every domain signs twice (RFC 8463 §2): Ed25519 for verifiers that support it and RSA-2048
 * for the rest.
 */
export function generateDkimPair(now: Date, sequence: number): GeneratedDkimKey[] {
  const names = selectorNames(now, sequence);
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const ed25519 = generateKeyPairSync('ed25519');
  return [
    {
      algorithm: 'rsa-sha256',
      selector: names.rsa,
      privateKeyPem: rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      publicKeyPem: rsa.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    },
    {
      algorithm: 'ed25519-sha256',
      selector: names.ed25519,
      privateKeyPem: ed25519.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      publicKeyPem: ed25519.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    },
  ];
}

/** Retiring keys keep verifying in-flight mail for this long before they are withdrawn. */
export const RETIRING_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
