// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/protect.test.ts
// Responsibility:   Implements protect.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeAll, describe, expect, it } from 'vitest';
import { makeIdentity, type TestIdentity } from '../test-support/certificates.js';
import { textOf } from './mime.js';
import { pgpGenerate } from './pgp.js';
import { type OutgoingMessage, protectWithPgp, protectWithSmime } from './protect.js';
import { CryptoError } from './types.js';

const PASSPHRASE = 'dobre-haslo-1';

const message = (content: Partial<OutgoingMessage['content']> = {}): OutgoingMessage => ({
  headers: { from: 'anna@example.pl', to: ['ola@example.pl'], subject: 'Temat' },
  content: { text: 'Plain body', files: [], ...content },
});

let anna: { privateKey: string; publicKey: string };
let smime: TestIdentity;

beforeAll(async () => {
  anna = await pgpGenerate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
  smime = await makeIdentity({ name: 'Anna S', alternativeEmails: ['anna@example.pl'] });
}, 30_000);

const reasonOf = async (action: () => unknown): Promise<string | undefined> => {
  try {
    await action();
  } catch (error) {
    return error instanceof CryptoError ? `${error.reason}:${error.detail.join(',')}` : `other: ${String(error)}`;
  }
  return undefined;
};

describe('OpenPGP protection', () => {
  const signer = () => ({ armored: anna.privateKey, passphrase: PASSPHRASE });

  it('wraps an encrypted message in the PGP/MIME structure and leaves the headers readable', async () => {
    const raw = textOf(await protectWithPgp(message(), { encrypt: true, sign: false }, { recipients: [anna.publicKey] }));
    expect(raw).toMatch(/^From: anna@example\.pl\r\nTo: ola@example\.pl\r\nSubject: Temat\r\n/);
    expect(raw).toMatch(/Content-Type: multipart\/encrypted;\s+boundary=/);
    expect(raw).toContain('protocol="application/pgp-encrypted"');
    expect(raw).toContain('Version: 1');
    expect(raw).toContain('BEGIN PGP MESSAGE');
    expect(raw).not.toContain('Plain body');
  });

  it('signs inside an encrypted message, and with a detached signature when it is not encrypted', async () => {
    const encrypted = await protectWithPgp(message(), { encrypt: true, sign: true }, { recipients: [anna.publicKey], signer: signer() });
    expect(textOf(encrypted)).toContain('BEGIN PGP MESSAGE');
    const signed = textOf(await protectWithPgp(message(), { encrypt: false, sign: true }, { recipients: [], signer: signer() }));
    expect(signed).toContain('multipart/signed');
    expect(signed).toContain('protocol="application/pgp-signature"');
    expect(signed).toMatch(/micalg=pgp-sha(256|384|512)/);
    expect(signed).toContain('BEGIN PGP SIGNATURE');
    expect(signed).toContain('Plain body');
  });

  it('will not fall back to a weaker form when the key to sign with is missing', async () => {
    expect(await reasonOf(() => protectWithPgp(message(), { encrypt: true, sign: true }, { recipients: [anna.publicKey] }))).toBe('no-key:');
    expect(await reasonOf(() => protectWithPgp(message(), { encrypt: false, sign: true }, { recipients: [] }))).toBe('no-key:');
  });
});

describe('S/MIME protection', () => {
  it('signs with a detached signature part', async () => {
    const raw = textOf(await protectWithSmime(message(), { encrypt: false, sign: true }, { recipients: [], signer: smime }));
    expect(raw).toContain('protocol="application/pkcs7-signature"');
    expect(raw).toContain('micalg=sha-256');
    expect(raw).toContain('name=smime.p7s');
    expect(raw).toContain('Plain body');
  });

  it('envelopes a message, signed or not', async () => {
    const plain = textOf(await protectWithSmime(message(), { encrypt: true, sign: false }, { recipients: [smime.certificates] }));
    expect(plain).toContain('smime-type=enveloped-data');
    expect(plain).toContain('Content-Transfer-Encoding: base64');
    expect(plain).not.toContain('Plain body');
    const signed = textOf(
      await protectWithSmime(message(), { encrypt: true, sign: true }, { recipients: [smime.certificates], signer: smime }),
    );
    expect(signed).toContain('name=smime.p7m');
    expect(signed).not.toContain('multipart/signed');
  });

  it('refuses to sign without an identity and to do nothing', async () => {
    expect(await reasonOf(() => protectWithSmime(message(), { encrypt: false, sign: true }, { recipients: [] }))).toBe('no-key:');
    expect(await reasonOf(() => protectWithSmime(message(), { encrypt: false, sign: false }, { recipients: [] }))).toBe(
      'unsupported:nothing-to-do',
    );
  });

  it('refuses to envelope for nobody', async () => {
    expect(await reasonOf(() => protectWithSmime(message(), { encrypt: true, sign: false }, { recipients: [] }))).toBe('no-recipient-key:');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
