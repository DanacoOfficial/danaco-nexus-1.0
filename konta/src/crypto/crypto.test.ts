import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { checkPassword, hashPassword, verifyPassword } from './password.js';
import { SecretBox } from './secret-box.js';
import { constantTimeEqual, generateToken, hashToken } from './tokens.js';

describe('password policy', () => {
  it('accepts a long, varied passphrase', () => {
    expect(checkPassword('Violet-Harbor-Lantern-2026', 'jan@example.com', 12)).toEqual([]);
  });

  it('reports every problem of a bad password', () => {
    expect(checkPassword('janjan', 'jan@example.com', 12)).toEqual([
      'too_short',
      'contains_email',
      'low_variety',
    ]);
    expect(checkPassword('x'.repeat(257), 'a@example.com', 12)).toEqual(['too_long', 'low_variety']);
    expect(checkPassword('Nexusmail2026', 'someone@example.com', 8)).toContain('too_common');
    // A short local part is too generic to count as reuse of the address.
    expect(checkPassword('ab-Correct-Horse-2026', 'ab@example.com', 12)).toEqual([]);
    expect(checkPassword('Violet-Harbor-Lantern-2026', 'no-at-sign', 12)).toEqual([]);
  });

  it('hashes with Argon2id and verifies without throwing on malformed hashes', async () => {
    const hash = await hashPassword('Violet-Harbor-Lantern-2026');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'Violet-Harbor-Lantern-2026')).toBe(true);
    expect(await verifyPassword(hash, 'wrong')).toBe(false);
    expect(await verifyPassword('not-a-hash', 'x')).toBe(false);
  });
});

describe('secret box', () => {
  const box = new SecretBox(randomBytes(32).toString('base64'));

  it('round-trips and binds the value to its associated data', () => {
    const sealed = box.seal('totp-secret', 'totp:user-1');
    expect(box.open(sealed, 'totp:user-1')).toBe('totp-secret');
    expect(() => box.open(sealed, 'totp:user-2')).toThrow();
  });

  it('rejects short keys and foreign formats', () => {
    expect(() => new SecretBox(randomBytes(16).toString('base64'))).toThrow('32 bytes');
    expect(() => box.open('v0.a.b.c', 'x')).toThrow('Unsupported sealed value');
    expect(() => box.open('garbage', 'x')).toThrow('Unsupported sealed value');
  });

  it('refuses a truncated authentication tag', () => {
    const [version, nonce, body, tag] = box.seal('totp-secret', 'totp:user-1').split('.');
    const short = Buffer.from(tag ?? '', 'base64url')
      .subarray(0, 4)
      .toString('base64url');
    expect(() => box.open([version, nonce, body, short].join('.'), 'totp:user-1')).toThrow();
  });
});

describe('link tokens', () => {
  it('generates distinct 256-bit tokens and hashes them deterministically', () => {
    const token = generateToken();
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(generateToken()).not.toBe(token);
    expect(hashToken(token)).toBe(hashToken(token));
  });

  it('compares in constant time', () => {
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });
});
