// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/pgp.test.ts
// Responsibility:   Implements pgp.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as openpgp from 'openpgp';
import { beforeAll, describe, expect, it } from 'vitest';
import { bytesOf, textOf } from './mime.js';
import {
  pgpAutocryptKeydata,
  pgpCanEncrypt,
  pgpChangePassphrase,
  pgpCheckPassphrase,
  pgpDecrypt,
  pgpEncrypt,
  pgpGenerate,
  pgpKeyIds,
  pgpMicalg,
  pgpOpenSetupMessage,
  pgpPublicArmor,
  pgpPublicBinary,
  pgpRecipientKeyIds,
  pgpSetupMessage,
  pgpSignDetached,
  pgpSummary,
  pgpVerifyCleartext,
  pgpVerifyDetached,
  setupPassphrase,
} from './pgp.js';
import { CryptoError } from './types.js';

const PASSPHRASE = 'dobre-haslo-1';

interface Pair {
  privateKey: string;
  publicKey: string;
  revocationCertificate: string;
}

let anna: Pair;
let ola: Pair;

beforeAll(async () => {
  anna = await pgpGenerate({ name: 'Anna Nowak', email: 'Anna@Example.PL', passphrase: PASSPHRASE });
  ola = await pgpGenerate({ name: 'Ola Kowalska', email: 'ola@example.pl', passphrase: PASSPHRASE });
}, 60_000);

const reasonOf = async (action: () => unknown): Promise<string | undefined> => {
  try {
    await action();
  } catch (error) {
    return error instanceof CryptoError ? error.reason : `other: ${String(error)}`;
  }
  return undefined;
};

describe('describing keys', () => {
  it('reads the addresses, name, validity and algorithm of a public and of a secret key', async () => {
    const publicSummary = await pgpSummary(anna.publicKey);
    expect(publicSummary).toMatchObject({
      protocol: 'openpgp',
      emails: ['anna@example.pl'],
      name: 'Anna Nowak',
      hasSecret: false,
    });
    expect(publicSummary.algorithm).toMatch(/ed25519|curve25519/i);
    expect(publicSummary.fingerprint).toMatch(/^[0-9a-f]{40,64}$/);
    expect(Date.parse(publicSummary.created)).not.toBeNaN();
    expect(Date.parse(publicSummary.expires ?? '')).toBeGreaterThan(Date.now());
    const secretSummary = await pgpSummary(anna.privateKey);
    expect(secretSummary.hasSecret).toBe(true);
    expect(secretSummary.fingerprint).toBe(publicSummary.fingerprint);
  });

  it('reads a binary key and a key whose user ID is a bare address', async () => {
    const binary = await pgpPublicBinary(anna.publicKey);
    expect((await pgpSummary(binary)).emails).toEqual(['anna@example.pl']);
    const bare = await openpgp.generateKey({ userIDs: [{ name: 'bare@example.pl' }], format: 'armored', type: 'ecc' });
    expect(await pgpSummary(bare.publicKey)).toMatchObject({ emails: ['bare@example.pl'], name: 'bare@example.pl' });
  });

  it('reports a key without an expiry date and a user ID without an address', async () => {
    const forever = await openpgp.generateKey({
      userIDs: [{ name: 'Bez adresu' }],
      format: 'armored',
      type: 'ecc',
      keyExpirationTime: 0,
    });
    expect(await pgpSummary(forever.publicKey)).toMatchObject({ emails: [], expires: null, name: 'Bez adresu' });
  });

  it('describes an RSA key by its size', async () => {
    const rsa = await openpgp.generateKey({
      userIDs: [{ name: 'Rsa', email: 'rsa@example.pl' }],
      format: 'armored',
      type: 'rsa',
      rsaBits: 2048,
    });
    expect((await pgpSummary(rsa.publicKey)).algorithm).toMatch(/rsa.*2048/i);
  });

  it('refuses text that is not a key', async () => {
    expect(await reasonOf(() => pgpSummary('hello'))).toBe('invalid-key');
    expect(await reasonOf(() => pgpSummary(new Uint8Array([1, 2, 3])))).toBe('invalid-key');
    expect(await reasonOf(() => pgpPublicArmor('-----BEGIN PGP PRIVATE ' + 'KEY BLOCK-----\nx\n-----END PGP PRIVATE ' + 'KEY BLOCK-----'))).toBe(
      'invalid-key',
    );
  });

  it('cuts a secret key down to its public part', async () => {
    const armor = await pgpPublicArmor(anna.privateKey);
    expect(armor).toContain('BEGIN PGP PUBLIC KEY BLOCK');
    expect(armor).not.toContain('PRIVATE');
    expect((await pgpSummary(armor)).fingerprint).toBe((await pgpSummary(anna.publicKey)).fingerprint);
  });

  it('lists the key IDs of a key and its subkeys', async () => {
    const ids = await pgpKeyIds(anna.publicKey);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('making keys', () => {
  it('requires a passphrase of at least eight characters', async () => {
    await expect(pgpGenerate({ name: 'A', email: 'a@x.pl', passphrase: 'krótkie' })).rejects.toMatchObject({
      reason: 'wrong-passphrase',
      detail: ['short'],
    });
  });

  it('produces a revocation certificate next to the pair', () => {
    expect(anna.revocationCertificate).toContain('BEGIN PGP PUBLIC KEY BLOCK');
  });
});

describe('passphrases', () => {
  it('changes the passphrase of a secret key', async () => {
    const changed = await pgpChangePassphrase({ armored: anna.privateKey, passphrase: PASSPHRASE }, 'nowe-haslo-22');
    await expect(pgpCheckPassphrase({ armored: changed, passphrase: 'nowe-haslo-22' })).resolves.toBeUndefined();
    expect(await reasonOf(() => pgpCheckPassphrase({ armored: changed, passphrase: PASSPHRASE }))).toBe('wrong-passphrase');
  });

  it('asks for the passphrase through a function and keeps a refusal to answer apart from a wrong answer', async () => {
    await expect(pgpCheckPassphrase({ armored: anna.privateKey, passphrase: () => Promise.resolve(PASSPHRASE) })).resolves.toBeUndefined();
    expect(
      await reasonOf(() =>
        pgpCheckPassphrase({ armored: anna.privateKey, passphrase: () => Promise.reject(new CryptoError('locked')) }),
      ),
    ).toBe('locked');
    expect(await reasonOf(() => pgpCheckPassphrase({ armored: 'not a key', passphrase: PASSPHRASE }))).toBe('invalid-key');
  });
});

describe('encryption', () => {
  it('encrypts to several keys and each recipient opens the message', async () => {
    const armored = await pgpEncrypt({ data: bytesOf('Dzień dobry'), recipients: [anna.publicKey, ola.publicKey] });
    expect(armored).toContain('BEGIN PGP MESSAGE');
    for (const pair of [anna, ola]) {
      const opened = await pgpDecrypt({ armored, secrets: [{ armored: pair.privateKey, passphrase: PASSPHRASE }], verifyWith: [] });
      expect(textOf(opened.data)).toBe('Dzień dobry');
      expect(opened.signatures).toEqual([]);
    }
    expect((await pgpRecipientKeyIds(armored)).length).toBe(2);
  });

  it('needs a recipient and a readable key for each', async () => {
    expect(await reasonOf(() => pgpEncrypt({ data: bytesOf('x'), recipients: [] }))).toBe('no-recipient-key');
    expect(await reasonOf(() => pgpEncrypt({ data: bytesOf('x'), recipients: ['junk'] }))).toBe('invalid-key');
  });

  it('refuses to sign with a wrong passphrase', async () => {
    expect(
      await reasonOf(() =>
        pgpEncrypt({ data: bytesOf('x'), recipients: [ola.publicKey], sign: { armored: anna.privateKey, passphrase: 'zle-haslo-9' } }),
      ),
    ).toBe('wrong-passphrase');
  });

  it('checks the signature inside an encrypted message against the keys it is given', async () => {
    const armored = await pgpEncrypt({
      data: bytesOf('podpisane'),
      recipients: [ola.publicKey],
      sign: { armored: anna.privateKey, passphrase: PASSPHRASE },
    });
    const secrets = [{ armored: ola.privateKey, passphrase: PASSPHRASE }];
    const known = await pgpDecrypt({ armored, secrets, verifyWith: [anna.publicKey] });
    expect(known.signatures).toHaveLength(1);
    expect(known.signatures[0]).toMatchObject({ valid: true });
    const unknown = await pgpDecrypt({ armored, secrets, verifyWith: [] });
    expect(unknown.signatures[0]).toMatchObject({ valid: false, unknownKey: true });
    const stranger = await pgpDecrypt({ armored, secrets, verifyWith: [ola.publicKey] });
    expect(stranger.signatures[0]).toMatchObject({ valid: false, unknownKey: true });
  });

  it('names what is wrong when a message cannot be opened', async () => {
    const armored = await pgpEncrypt({ data: bytesOf('x'), recipients: [anna.publicKey] });
    expect(await reasonOf(() => pgpDecrypt({ armored, secrets: [], verifyWith: [] }))).toBe('no-key');
    expect(await reasonOf(() => pgpDecrypt({ armored: 'junk', secrets: [{ armored: anna.privateKey, passphrase: PASSPHRASE }], verifyWith: [] }))).toBe(
      'damaged',
    );
    expect(
      await reasonOf(() => pgpDecrypt({ armored, secrets: [{ armored: ola.privateKey, passphrase: PASSPHRASE }], verifyWith: [] })),
    ).toBe('not-for-me');
    expect(
      await reasonOf(() => pgpDecrypt({ armored, secrets: [{ armored: anna.privateKey, passphrase: 'zle-haslo-9' }], verifyWith: [] })),
    ).toBe('wrong-passphrase');
    expect(
      await reasonOf(() =>
        pgpDecrypt({
          armored,
          secrets: [{ armored: anna.privateKey, passphrase: () => Promise.reject(new CryptoError('locked')) }],
          verifyWith: [],
        }),
      ),
    ).toBe('locked');
    expect(await reasonOf(() => pgpDecrypt({ armored, secrets: [{ armored: anna.privateKey, passphrase: PASSPHRASE }], verifyWith: ['junk'] }))).toBe(
      'invalid-key',
    );
  });

  it('skips secrets that cannot be read and still opens with the one that fits', async () => {
    const armored = await pgpEncrypt({ data: bytesOf('x'), recipients: [anna.publicKey] });
    const opened = await pgpDecrypt({
      armored,
      secrets: [
        { armored: 'not a key', passphrase: PASSPHRASE },
        { armored: ola.privateKey, passphrase: PASSPHRASE },
        { armored: anna.privateKey, passphrase: PASSPHRASE },
      ],
      verifyWith: [],
    });
    expect(textOf(opened.data)).toBe('x');
  });

  it('reports a message whose encrypted body was changed as damaged', async () => {
    const armored = await pgpEncrypt({ data: bytesOf('x'.repeat(300)), recipients: [anna.publicKey] });
    const lines = armored.split('\n');
    const middle = Math.floor(lines.length / 2);
    const line = lines[middle] ?? '';
    lines[middle] = (line.startsWith('A') ? 'B' : 'A') + line.slice(1);
    const reason = await reasonOf(() =>
      pgpDecrypt({ armored: lines.join('\n'), secrets: [{ armored: anna.privateKey, passphrase: PASSPHRASE }], verifyWith: [] }),
    );
    expect(['damaged', 'not-for-me']).toContain(reason);
  });

  it('reads the key IDs a message is encrypted to and refuses text that is not a message', async () => {
    expect(await reasonOf(() => pgpRecipientKeyIds('junk'))).toBe('damaged');
  });
});

describe('detached and clear signatures', () => {
  it('signs and verifies, tells a changed content and an unknown signer', async () => {
    const signature = await pgpSignDetached(bytesOf('treść'), { armored: anna.privateKey, passphrase: PASSPHRASE });
    const good = await pgpVerifyDetached({ data: bytesOf('treść'), signature, keys: [anna.publicKey] });
    expect(good).toHaveLength(1);
    expect(good[0]).toMatchObject({ valid: true });
    const changed = await pgpVerifyDetached({ data: bytesOf('inna'), signature, keys: [anna.publicKey] });
    expect(changed[0]).toMatchObject({ valid: false });
    expect(changed[0]?.unknownKey).toBeUndefined();
    const stranger = await pgpVerifyDetached({ data: bytesOf('treść'), signature, keys: [ola.publicKey] });
    expect(stranger[0]).toMatchObject({ valid: false, unknownKey: true });
  });

  it('refuses a signature that cannot be read and a key that cannot be used', async () => {
    expect(await reasonOf(() => pgpVerifyDetached({ data: bytesOf('x'), signature: 'junk', keys: [] }))).toBe('damaged');
    const signature = await pgpSignDetached(bytesOf('x'), { armored: anna.privateKey, passphrase: PASSPHRASE });
    expect(await reasonOf(() => pgpVerifyDetached({ data: bytesOf('x'), signature, keys: ['junk'] }))).toBe('invalid-key');
    expect(await reasonOf(() => pgpSignDetached(bytesOf('x'), { armored: anna.privateKey, passphrase: 'zle-haslo-9' }))).toBe(
      'wrong-passphrase',
    );
  });

  it('names the hash a signature used for the micalg parameter', async () => {
    const signature = await pgpSignDetached(bytesOf('x'), { armored: anna.privateKey, passphrase: PASSPHRASE });
    expect(await pgpMicalg(signature)).toMatch(/^pgp-sha(256|384|512)$/);
    expect(await pgpMicalg('not a signature')).toBe('pgp-sha256');
  });

  it('verifies a clear-signed text and refuses a damaged one', async () => {
    const decrypted = await openpgp.decryptKey({
      privateKey: await openpgp.readPrivateKey({ armoredKey: anna.privateKey }),
      passphrase: PASSPHRASE,
    });
    const message = await openpgp.createCleartextMessage({ text: 'Jawny tekst\nz podpisem' });
    const cleartext = await openpgp.sign({ message, signingKeys: decrypted });
    const verified = await pgpVerifyCleartext(cleartext, [anna.publicKey]);
    expect(verified.text).toBe('Jawny tekst\nz podpisem');
    expect(verified.signatures[0]).toMatchObject({ valid: true });
    const unknown = await pgpVerifyCleartext(cleartext, []);
    expect(unknown.signatures[0]).toMatchObject({ valid: false, unknownKey: true });
    expect(await reasonOf(() => pgpVerifyCleartext('junk', []))).toBe('damaged');
  });
});

describe('what a key can still do', () => {
  it('can encrypt a good key and not a damaged one', async () => {
    expect(await pgpCanEncrypt(anna.publicKey)).toBe(true);
    expect(await pgpCanEncrypt(anna.privateKey)).toBe(true);
    expect(await pgpCanEncrypt('junk')).toBe(false);
  });

  it('cannot encrypt a revoked key', async () => {
    const pair = await openpgp.generateKey({ userIDs: [{ name: 'R', email: 'r@example.pl' }], format: 'armored', type: 'ecc' });
    const revoked = await openpgp.revokeKey({
      key: await openpgp.readKey({ armoredKey: pair.publicKey }),
      revocationCertificate: pair.revocationCertificate,
      format: 'armored',
    });
    expect(await pgpCanEncrypt(revoked.publicKey)).toBe(false);
  });

  it('writes the key for an Autocrypt header as base64 without line breaks', async () => {
    const keydata = await pgpAutocryptKeydata(anna.publicKey);
    expect(keydata).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(Array.from(atob(keydata), (char) => char.charCodeAt(0))).toEqual(Array.from(await pgpPublicBinary(anna.publicKey)));
  });
});

describe('Autocrypt Setup Message', () => {
  it('makes a passphrase of nine groups of four digits', () => {
    expect(setupPassphrase()).toMatch(/^(\d{4}-){8}\d{4}$/);
  });

  it('draws again when the random value falls into the biased part of the range', () => {
    const values = [
      new Uint8Array(new Uint16Array([65_000]).buffer),
      ...Array.from({ length: 36 }, (_, index) => new Uint8Array(new Uint16Array([index % 10]).buffer)),
    ];
    let next = 0;
    const passphrase = setupPassphrase(() => values[next++] ?? new Uint8Array(2));
    expect(next).toBe(37);
    expect(passphrase.replaceAll('-', '')).toBe(Array.from({ length: 36 }, (_, index) => String(index % 10)).join(''));
  });

  it('carries the secret key to another device with the setup passphrase', async () => {
    const setup = setupPassphrase();
    const message = await pgpSetupMessage({ armored: anna.privateKey, passphrase: PASSPHRASE }, setup);
    expect(message).toContain('Passphrase-Format: numeric9x4');
    expect(message).toContain(`Passphrase-Begin: ${setup.slice(0, 2)}`);
    const key = await pgpOpenSetupMessage(message, setup);
    expect(key).toMatch(/^-----BEGIN PGP PRIVATE\sKEY BLOCK-----/);
    expect((await pgpSummary(key)).fingerprint).toBe((await pgpSummary(anna.privateKey)).fingerprint);
    await expect(pgpCheckPassphrase({ armored: key, passphrase: PASSPHRASE })).resolves.toBeUndefined();
    expect(await pgpOpenSetupMessage(message, ` ${setup} `.replaceAll('-', '- '))).toBe(key);
  });

  it('names a wrong setup passphrase and a message that holds no key', async () => {
    const message = await pgpSetupMessage({ armored: anna.privateKey, passphrase: PASSPHRASE }, setupPassphrase());
    expect(await reasonOf(() => pgpOpenSetupMessage(message, '0000-0000-0000-0000-0000-0000-0000-0000-0000'))).toBe('wrong-passphrase');
    expect(await reasonOf(() => pgpOpenSetupMessage('junk', 'x'))).toBe('wrong-passphrase');
    const plain = await openpgp.encrypt({ message: await openpgp.createMessage({ text: 'no key inside' }), passwords: ['1234'], format: 'armored' });
    expect(await reasonOf(() => pgpOpenSetupMessage(plain as string, '1234'))).toBe('damaged');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
