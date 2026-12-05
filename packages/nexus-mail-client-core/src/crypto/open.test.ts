// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/open.test.ts
// Responsibility:   Implements open.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as asn1js from 'asn1js';
import * as pkijs from 'pkijs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { makeIdentity, type TestIdentity } from '../test-support/certificates.js';
import { base64Lines, bytesOf, contentEntity, entityBytes, messageBytes, textOf } from './mime.js';
import { openInlinePgp, type OpenContext, openProtectedMessage } from './open.js';
import { pgpEncrypt, pgpGenerate, pgpSignDetached } from './pgp.js';
import { type OutgoingMessage, protectWithPgp, protectWithSmime } from './protect.js';
import { CryptoError } from './types.js';
import * as openpgp from 'openpgp';

const PASSPHRASE = 'dobre-haslo-1';

const outgoing = (extra: Partial<OutgoingMessage['content']> = {}): OutgoingMessage => ({
  headers: { from: 'anna@example.pl', to: ['ola@example.pl'], subject: 'Temat' },
  content: { text: 'Plain body', files: [], ...extra },
});

let anna: { privateKey: string; publicKey: string };
let ola: { privateKey: string; publicKey: string };
let annaSmime: TestIdentity;
let olaSmime: TestIdentity;

beforeAll(async () => {
  anna = await pgpGenerate({ name: 'Anna', email: 'anna@example.pl', passphrase: PASSPHRASE });
  ola = await pgpGenerate({ name: 'Ola', email: 'ola@example.pl', passphrase: PASSPHRASE });
  annaSmime = await makeIdentity({ name: 'Anna S', alternativeEmails: ['anna@example.pl'] });
  olaSmime = await makeIdentity({ name: 'Ola S', alternativeEmails: ['ola@example.pl'], serial: 2 });
}, 60_000);

const context = (over: Partial<OpenContext> = {}): OpenContext => ({
  sender: 'anna@example.pl',
  pgpSecrets: () => Promise.resolve([{ armored: ola.privateKey, passphrase: PASSPHRASE }]),
  pgpSigners: () => [anna.publicKey],
  smimeIdentities: () => Promise.resolve([olaSmime]),
  ...over,
});

const signerFor = () => ({ armored: anna.privateKey, passphrase: PASSPHRASE });

const reasonOf = async (action: () => unknown): Promise<string | undefined> => {
  try {
    await action();
  } catch (error) {
    return error instanceof CryptoError ? error.reason : `other: ${String(error)}`;
  }
  return undefined;
};

describe('OpenPGP messages', () => {
  it('decrypts a message and reports the signature of the sender as valid', async () => {
    const raw = await protectWithPgp(outgoing(), { encrypt: true, sign: true }, { recipients: [ola.publicKey], signer: signerFor() });
    const opened = await openProtectedMessage(raw, context());
    expect(opened).toMatchObject({ protocol: 'openpgp', encrypted: true, text: expect.stringContaining('Plain body') });
    expect(opened?.signature).toMatchObject({ state: 'valid', signerEmail: 'anna@example.pl', differsFromSender: false, chainUnchecked: false });
  });

  it('flags a valid signature made by somebody else than the sender of the message', async () => {
    const raw = await protectWithPgp(outgoing(), { encrypt: true, sign: true }, { recipients: [ola.publicKey], signer: signerFor() });
    const opened = await openProtectedMessage(raw, context({ sender: 'ktos@example.pl' }));
    expect(opened?.signature).toMatchObject({ state: 'valid', differsFromSender: true });
    const noSender = await openProtectedMessage(raw, context({ sender: null }));
    expect(noSender?.signature).toMatchObject({ state: 'valid', differsFromSender: false });
  });

  it('reports a signature of a key it does not know, and an encrypted message without any', async () => {
    const raw = await protectWithPgp(outgoing(), { encrypt: true, sign: true }, { recipients: [ola.publicKey], signer: signerFor() });
    expect((await openProtectedMessage(raw, context({ pgpSigners: () => [] })))?.signature.state).toBe('unknown-key');
    const unsigned = await protectWithPgp(outgoing(), { encrypt: true, sign: false }, { recipients: [ola.publicKey] });
    expect((await openProtectedMessage(unsigned, context()))?.signature.state).toBe('none');
  });

  it('opens a message signed with a detached signature and notices a changed text', async () => {
    const raw = await protectWithPgp(outgoing(), { encrypt: false, sign: true }, { recipients: [], signer: signerFor() });
    const opened = await openProtectedMessage(raw, context());
    expect(opened).toMatchObject({ protocol: 'openpgp', encrypted: false, text: expect.stringContaining('Plain body') });
    expect(opened?.signature.state).toBe('valid');
    const changed = await openProtectedMessage(bytesOf(textOf(raw).replace('Plain body', 'Plain bodz')), context());
    expect(changed?.signature.state).toBe('invalid');
    expect((await openProtectedMessage(raw, context({ pgpSigners: () => [] })))?.signature.state).toBe('unknown-key');
  });

  it('opens a signed message that carries an encrypted one inside', async () => {
    const armored = await pgpEncrypt({
      data: entityBytes(contentEntity({ text: 'Plain body', files: [] })),
      recipients: [ola.publicKey],
    });
    const signedBytes = bytesOf(
      [
        'Content-Type: multipart/encrypted; protocol="application/pgp-encrypted"; boundary="e1"',
        '',
        '--e1',
        'Content-Type: application/pgp-encrypted',
        '',
        'Version: 1',
        '--e1',
        'Content-Type: application/octet-stream',
        '',
        armored.replace(/\r?\n/g, '\r\n'),
        '--e1--',
      ].join('\r\n'),
    );
    const signature = await pgpSignDetached(signedBytes, signerFor());
    const raw = bytesOf(
      [
        'Content-Type: multipart/signed; protocol="application/pgp-signature"; micalg=pgp-sha256; boundary="b1"',
        '',
        '--b1',
        textOf(signedBytes),
        '--b1',
        'Content-Type: application/pgp-signature',
        '',
        signature.replace(/\r?\n/g, '\r\n'),
        '--b1--',
        '',
      ].join('\r\n'),
    );
    const opened = await openProtectedMessage(raw, context());
    expect(opened).toMatchObject({ protocol: 'openpgp', encrypted: true });
    expect(opened?.text).toContain('Plain body');
  });

  it('refuses an encrypted message with a damaged structure or for another person', async () => {
    const head = 'Content-Type: multipart/encrypted; protocol="application/pgp-encrypted"';
    expect(await reasonOf(() => openProtectedMessage(bytesOf(`${head}\r\n\r\nbody`), context()))).toBe('damaged');
    expect(await reasonOf(() => openProtectedMessage(bytesOf(`${head}; boundary="x"\r\n\r\n--x\r\n\r\none\r\n--x--\r\n`), context()))).toBe('damaged');
    const raw = await protectWithPgp(outgoing(), { encrypt: true, sign: false }, { recipients: [ola.publicKey] });
    expect(await reasonOf(() => openProtectedMessage(raw, context({ pgpSecrets: () => Promise.resolve([]) })))).toBe('no-key');
  });

  it('returns nothing for a signed message of an unknown kind and for a plain one', async () => {
    const unknown = bytesOf(
      'Content-Type: multipart/signed; protocol="application/x-other"; boundary="b"\r\n\r\n--b\r\n\r\nbody\r\n--b\r\nContent-Type: application/x-other\r\n\r\nsig\r\n--b--\r\n',
    );
    expect(await openProtectedMessage(unknown, context())).toBeNull();
    expect(await openProtectedMessage(bytesOf('Subject: x\r\n\r\nHello'), context())).toBeNull();
    const damaged = bytesOf('Content-Type: multipart/signed; protocol="application/pgp-signature"; boundary="b"\r\n\r\n--b--\r\n');
    expect(await reasonOf(() => openProtectedMessage(damaged, context()))).toBe('damaged');
    const noBoundary = bytesOf('Content-Type: multipart/signed; protocol="application/pgp-signature"\r\n\r\nx');
    expect(await reasonOf(() => openProtectedMessage(noBoundary, context()))).toBe('damaged');
  });

  it('returns attachments and pictures of the opened content', async () => {
    const raw = await protectWithPgp(
      outgoing({
        html: '<p>HTML body <img src="cid:logo@x"></p>',
        files: [
          { name: 'zażółć.txt', type: 'text/plain', bytes: bytesOf('plik') },
          { name: 'logo.png', type: 'image/png', bytes: new Uint8Array([137, 80, 78, 71]), cid: 'logo@x' },
        ],
      }),
      { encrypt: true, sign: false },
      { recipients: [ola.publicKey] },
    );
    const opened = await openProtectedMessage(raw, context());
    expect(opened?.html).toContain('HTML body');
    expect(opened?.attachments.map((entry) => [entry.name, entry.type, entry.cid])).toEqual(
      expect.arrayContaining([
        ['zażółć.txt', 'text/plain', null],
        ['logo.png', 'image/png', 'logo@x'],
      ]),
    );
    expect(textOf(opened!.attachments.find((entry) => entry.cid === null)!.bytes)).toBe('plik');
  });
});

describe('inline OpenPGP', () => {
  it('decrypts armor inside a text, with and without its closing line', async () => {
    const armored = await pgpEncrypt({ data: bytesOf('Sekret'), recipients: [ola.publicKey], sign: signerFor() });
    const opened = await openInlinePgp(`Hello\n${armored}\nBye`, context());
    expect(opened).toMatchObject({ text: 'Sekret', html: null, protocol: 'openpgp', encrypted: true });
    expect(opened?.signature.state).toBe('valid');
    const cut = armored.slice(0, armored.indexOf('-----END PGP MESSAGE-----'));
    expect(await reasonOf(() => openInlinePgp(cut, context()))).toBe('damaged');
  });

  it('verifies a clear-signed text', async () => {
    const key = await openpgp.decryptKey({ privateKey: await openpgp.readPrivateKey({ armoredKey: anna.privateKey }), passphrase: PASSPHRASE });
    const cleartext = await openpgp.sign({ message: await openpgp.createCleartextMessage({ text: 'Jawnie' }), signingKeys: key });
    const opened = await openInlinePgp(cleartext, context());
    expect(opened).toMatchObject({ text: 'Jawnie', encrypted: false, protocol: 'openpgp' });
    expect(opened?.signature.state).toBe('valid');
  });

  it('returns nothing for text without armor', async () => {
    expect(await openInlinePgp('nic ważnego', context())).toBeNull();
  });
});

describe('S/MIME messages', () => {
  it('verifies a detached signature and hands the certificates of the sender over to be kept', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: false, sign: true }, { recipients: [], signer: annaSmime });
    const learned = vi.fn();
    const opened = await openProtectedMessage(raw, context({ learnedCertificate: learned }));
    expect(opened).toMatchObject({ protocol: 'smime', encrypted: false, text: expect.stringContaining('Plain body') });
    expect(opened?.signature).toMatchObject({ state: 'valid', signerEmail: 'anna@example.pl', chainUnchecked: true });
    expect(learned).toHaveBeenCalledWith('anna@example.pl', expect.stringContaining('BEGIN CERTIFICATE'));
  });

  it('believes a known certificate and the first one seen, and not a different one', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: false, sign: true }, { recipients: [], signer: annaSmime });
    const learned = vi.fn();
    const trust = vi.fn<NonNullable<OpenContext['smimeTrust']>>();
    trust.mockReturnValueOnce('known');
    expect((await openProtectedMessage(raw, context({ smimeTrust: trust, learnedCertificate: learned })))?.signature.state).toBe('valid');
    trust.mockReturnValueOnce('changed');
    expect((await openProtectedMessage(raw, context({ smimeTrust: trust, learnedCertificate: learned })))?.signature.state).toBe('unknown-key');
    expect(learned).toHaveBeenCalledTimes(1);
    expect(trust).toHaveBeenCalledWith('anna@example.pl', expect.stringMatching(/^[0-9a-f]{64}$/));
  });

  it('reports a changed text as an invalid signature and keeps no certificate of it', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: false, sign: true }, { recipients: [], signer: annaSmime });
    const learned = vi.fn();
    const opened = await openProtectedMessage(bytesOf(textOf(raw).replace('Plain body', 'Plain bodz')), context({ learnedCertificate: learned }));
    expect(opened?.signature.state).toBe('invalid');
    expect(learned).not.toHaveBeenCalled();
  });

  it('accepts the older name of the signature type', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: false, sign: true }, { recipients: [], signer: annaSmime });
    const renamed = textOf(raw).replace('protocol="application/pkcs7-signature"', 'protocol="application/x-pkcs7-signature"');
    expect((await openProtectedMessage(bytesOf(renamed), context()))?.signature.state).toBe('valid');
  });

  it('decrypts a message for the person and reports who it was not for', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: true, sign: true }, { recipients: [olaSmime.certificates], signer: annaSmime });
    const opened = await openProtectedMessage(raw, context());
    expect(opened).toMatchObject({ protocol: 'smime', encrypted: true });
    expect(opened?.signature.state).toBe('valid');
    expect(await reasonOf(() => openProtectedMessage(raw, context({ smimeIdentities: () => Promise.resolve([annaSmime]) })))).toBe('not-for-me');
    expect(await reasonOf(() => openProtectedMessage(raw, context({ smimeIdentities: () => Promise.resolve([]) })))).toBe('no-key');
  });

  it('tries each identity until one opens the message', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: true, sign: false }, { recipients: [olaSmime.certificates] });
    const opened = await openProtectedMessage(raw, context({ smimeIdentities: () => Promise.resolve([annaSmime, olaSmime]) }));
    expect(opened?.text).toContain('Plain body');
    expect(opened?.signature.state).toBe('none');
  });

  it('passes on a failure that is not about the recipient', async () => {
    const raw = await protectWithSmime(outgoing(), { encrypt: true, sign: false }, { recipients: [olaSmime.certificates] });
    const broken = { certificates: olaSmime.certificates, privateKey: 'not a key' };
    expect(await reasonOf(() => openProtectedMessage(raw, context({ smimeIdentities: () => Promise.resolve([broken]) })))).toBe('invalid-key');
  });

  it('opens an opaque signature that holds the message', async () => {
    const entity = entityBytes({ headers: [['Content-Type', 'text/plain; charset=utf-8']], body: bytesOf('Opaque body') });
    const signedData = new pkijs.SignedData({
      version: 1,
      encapContentInfo: new pkijs.EncapsulatedContentInfo({
        eContentType: '1.2.840.113549.1.7.1',
        eContent: new asn1js.OctetString({ valueHex: entity.slice().buffer }),
      }),
      signerInfos: [
        new pkijs.SignerInfo({
          version: 1,
          sid: new pkijs.IssuerAndSerialNumber({ issuer: annaSmime.certificate.issuer, serialNumber: annaSmime.certificate.serialNumber }),
        }),
      ],
      certificates: [annaSmime.certificate],
    });
    await signedData.sign(annaSmime.keys.privateKey, 0, 'SHA-256');
    const info = new pkijs.ContentInfo({ contentType: '1.2.840.113549.1.7.2', content: signedData.toSchema(true) });
    const body = base64Lines(new Uint8Array(info.toSchema().toBER(false)));
    const raw = messageBytes(
      { from: 'anna@example.pl', to: ['ola@example.pl'], subject: 'Opaque' },
      {
        headers: [
          ['Content-Type', 'application/pkcs7-mime; smime-type=signed-data; name=smime.p7m'],
          ['Content-Transfer-Encoding', 'base64'],
        ],
        body: bytesOf(body),
      },
    );
    const learned = vi.fn();
    const opened = await openProtectedMessage(raw, context({ learnedCertificate: learned }));
    expect(opened).toMatchObject({ protocol: 'smime', encrypted: false, text: expect.stringContaining('Opaque body') });
    expect(opened?.signature.state).toBe('valid');
    expect(learned).toHaveBeenCalled();
  });

  it('refuses a PKCS#7 part that holds neither signed nor enveloped data', async () => {
    const raw = bytesOf('Content-Type: application/pkcs7-mime\r\nContent-Transfer-Encoding: base64\r\n\r\nAQID\r\n');
    expect(await reasonOf(() => openProtectedMessage(raw, context()))).toBe('damaged');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
