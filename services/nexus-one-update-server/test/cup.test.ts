// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/test/cup.test.ts
// Responsibility:   Implements cup.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHash, generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CupSigner, parseCup2Key } from '../src/cup.js';

const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest();

describe('CUP', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const signer = new CupSigner([{ version: 7, privateKey }]);

  it('parses cup2key values', () => {
    expect(parseCup2Key('7:abc-_1')).toEqual({ keyId: '7', nonce: 'abc-_1', cup2key: '7:abc-_1' });
    expect(parseCup2Key(undefined)).toBeUndefined();
    expect(parseCup2Key('ML-DSA-44-1:abc')).toBeUndefined();
    expect(parseCup2Key('7:')).toBeUndefined();
    expect(parseCup2Key('7:a b')).toBeUndefined();
  });

  it('signs the way components/client_update_protocol verifies', () => {
    const request = new TextEncoder().encode('{"request":{}}');
    const response = ')]}\'\n{"response":{}}';
    const params = parseCup2Key('7:bm9uY2U')!;
    expect(signer.has('7')).toBe(true);
    const [signatureHex, hashHex] = signer.proof(params, request, response).split(':');
    expect(hashHex).toBe(sha256(request).toString('hex'));
    const signature = Buffer.from(signatureHex!, 'hex');
    expect(signature.length).toBeGreaterThanOrEqual(8);
    expect(signature.length).toBeLessThanOrEqual(72);
    // Client side (cup.cc ValidateResponse): hash(hash(req) | hash(resp) | cup2key).
    const inner = createHash('sha256')
      .update(sha256(request))
      .update(sha256(response))
      .update('7:bm9uY2U')
      .digest();
    expect(verify('sha256', inner, { key: publicKey, dsaEncoding: 'der' }, signature)).toBe(true);
    // A different nonce must not verify.
    const other = createHash('sha256')
      .update(sha256(request))
      .update(sha256(response))
      .update('7:b3RoZXI')
      .digest();
    expect(verify('sha256', other, { key: publicKey, dsaEncoding: 'der' }, signature)).toBe(false);
  });

  it('rejects unknown key ids and unsuitable keys', () => {
    expect(signer.has('8')).toBe(false);
    expect(() =>
      signer.proof({ keyId: '8', nonce: 'n', cup2key: '8:n' }, new Uint8Array(), ''),
    ).toThrow(/Unknown CUP key/);
    const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
    expect(() => new CupSigner([{ version: 1, privateKey: rsa }])).toThrow(/not an EC private key/);
    const p384 = generateKeyPairSync('ec', { namedCurve: 'secp384r1' }).privateKey;
    expect(() => new CupSigner([{ version: 1, privateKey: p384 }])).toThrow(/not P-256/);
    expect(() => new CupSigner([{ version: 1, privateKey: publicKey }])).toThrow(
      /not an EC private key/,
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
