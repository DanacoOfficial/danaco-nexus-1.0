// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/vault.test.ts
// Responsibility:   Implements vault.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CredentialVault, VaultError } from './vault.js';

const key = () => randomBytes(32).toString('base64');

describe('CredentialVault', () => {
  it('opens what it sealed and never stores the plaintext', () => {
    const vault = new CredentialVault([key()]);
    const sealed = vault.seal('account-1', '{"password":"tajne"}');
    expect(sealed).not.toContain('tajne');
    expect(vault.open('account-1', sealed)).toBe('{"password":"tajne"}');
  });

  it('seals the same text differently every time', () => {
    const vault = new CredentialVault([key()]);
    expect(vault.seal('a', 'x')).not.toBe(vault.seal('a', 'x'));
  });

  it('refuses a value moved to another account', () => {
    const vault = new CredentialVault([key()]);
    const sealed = vault.seal('account-1', 'x');
    expect(() => vault.open('account-2', sealed)).toThrow(VaultError);
  });

  it('refuses tampered and malformed values', () => {
    const vault = new CredentialVault([key()]);
    const sealed = vault.seal('a', 'x');
    const [version, wrapped, body] = sealed.split('.');
    expect(() => vault.open('a', `${version}.${wrapped}.${body?.slice(0, -2)}AA`)).toThrow(VaultError);
    expect(() => vault.open('a', 'v1.only')).toThrow(VaultError);
    expect(() => vault.open('a', 'v9.a.b')).toThrow(VaultError);
    expect(() => vault.open('a', `${sealed}.extra`)).toThrow(VaultError);
    expect(() => vault.open('a', 'v1.AA.AA')).toThrow(VaultError);
  });

  it('opens values sealed with a previous master key and asks to seal them again', () => {
    const previous = key();
    const old = new CredentialVault([previous]).seal('a', 'x');
    const rotated = new CredentialVault([key(), previous]);
    expect(rotated.open('a', old)).toBe('x');
    expect(rotated.needsResealing('a', old)).toBe(true);
    expect(rotated.needsResealing('a', rotated.seal('a', 'x'))).toBe(false);
    expect(rotated.needsResealing('a', 'v1')).toBe(false);
  });

  it('rejects a master key that is not 32 bytes', () => {
    expect(() => new CredentialVault([])).toThrow(VaultError);
    expect(() => new CredentialVault([Buffer.alloc(16).toString('base64')])).toThrow(VaultError);
  });

  it('reports a key that opens nothing', () => {
    const sealed = new CredentialVault([key()]).seal('a', 'x');
    expect(() => new CredentialVault([key()]).open('a', sealed)).toThrow('no master key');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
