// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/test/crypto.test.ts
// Responsibility:   Implements crypto.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { constantTimeEqual, Keyring, randomToken, sha256 } from '../src/crypto';

const key = (fill: number) => Buffer.alloc(32, fill);

describe('Keyring', () => {
  const keyring = new Keyring({ id: 'k2', key: key(2) }, [{ id: 'k1', key: key(1) }]);

  it('round-trips with associated data', () => {
    const envelope = keyring.encrypt('JBSWY3DPEHPK3PXP', 'totp_credentials:acc-1');
    expect(envelope.subarray(0, 4).toString('latin1')).toBe('\u0001\u0002k2');
    expect(keyring.decryptString(envelope, 'totp_credentials:acc-1')).toBe('JBSWY3DPEHPK3PXP');
  });

  it('uses a fresh IV per encryption', () => {
    expect(keyring.encrypt('x', 'a').equals(keyring.encrypt('x', 'a'))).toBe(false);
  });

  it('rejects ciphertext moved to another row', () => {
    const envelope = keyring.encrypt('secret', 'provider_keys:1');
    expect(() => keyring.decrypt(envelope, 'provider_keys:2')).toThrow();
  });

  it('rejects tampered ciphertext', () => {
    const envelope = keyring.encrypt('secret', 'a');
    envelope[envelope.length - 1]! ^= 0xff;
    expect(() => keyring.decrypt(envelope, 'a')).toThrow();
  });

  it('rejects an envelope truncated into a shorter authentication tag', () => {
    const envelope = keyring.encrypt('', 'a');
    // Version, key id, IV and only 8 bytes of the 16-byte tag, no ciphertext.
    const truncated = envelope.subarray(0, 2 + 2 + 12 + 8);
    expect(() => keyring.decrypt(truncated, 'a')).toThrow();
  });

  it('decrypts data written with a previous key and flags it for rotation', () => {
    const old = new Keyring({ id: 'k1', key: key(1) }).encrypt('legacy', 'a');
    expect(keyring.decryptString(old, 'a')).toBe('legacy');
    expect(keyring.needsRotation(old)).toBe(true);
    expect(keyring.needsRotation(keyring.encrypt('new', 'a'))).toBe(false);
  });

  it('rejects unknown keys, versions and malformed keys', () => {
    const foreign = new Keyring({ id: 'k9', key: key(9) }).encrypt('x', 'a');
    expect(() => keyring.decrypt(foreign, 'a')).toThrow('Unknown key id k9');
    expect(() => keyring.decrypt(Buffer.from([9, 0]), 'a')).toThrow(
      'Unsupported ciphertext version',
    );
    expect(() => keyring.decrypt(Buffer.alloc(1), 'a')).toThrow('Unsupported ciphertext version');
    expect(() => new Keyring({ id: 'bad', key: Buffer.alloc(16) })).toThrow(
      'Key bad must be 32 bytes',
    );
    expect(() => new Keyring({ id: 'x'.repeat(256), key: key(1) })).toThrow('Key id too long');
  });

  it('builds from id:base64 specs', () => {
    const ring = Keyring.fromSpecs(`2026-09:${key(3).toString('base64')}`, [
      `2026-06:${key(4).toString('base64')}`,
    ]);
    const legacy = Keyring.fromSpecs(`2026-06:${key(4).toString('base64')}`).encrypt('v', 'a');
    expect(ring.decryptString(legacy, 'a')).toBe('v');
    expect(() => Keyring.fromSpecs('no-separator')).toThrow('Key spec must be');
    expect(() => Keyring.fromSpecs(':abc')).toThrow('Key spec must be');
  });
});

describe('helpers', () => {
  it('hashes, generates tokens and compares in constant time', () => {
    expect(sha256('abc').toString('hex')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    const token = randomToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken(8)).toHaveLength(11);
    expect(constantTimeEqual(Buffer.from('a'), Buffer.from('a'))).toBe(true);
    expect(constantTimeEqual(Buffer.from('a'), Buffer.from('b'))).toBe(false);
    expect(constantTimeEqual(Buffer.from('a'), Buffer.from('ab'))).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
