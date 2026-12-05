// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/smime.test.ts
// Responsibility:   Implements smime.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as asn1js from 'asn1js';
import * as pkijs from 'pkijs';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeIdentity, makePkcs12, pemOf, type TestIdentity } from '../test-support/certificates.js';
import {
  certificateEmails,
  certificatePem,
  parseCertificates,
  readPkcs12,
  smimeDecrypt,
  smimeEncrypt,
  smimeKind,
  smimeSignDetached,
  smimeSummary,
  smimeVerify,
  useWebCrypto,
} from './smime.js';
import { CryptoError } from './types.js';

const text = (value: string): Uint8Array => new TextEncoder().encode(value);
const der = (pem: string): Uint8Array =>
  Uint8Array.from(atob(pem.replace(/-----[A-Z ]+-----|\s+/g, '')), (char) => char.charCodeAt(0));

let anna: TestIdentity;
let ola: TestIdentity;
let curve: TestIdentity;
let authority: TestIdentity;
let issued: TestIdentity;

beforeAll(async () => {
  anna = await makeIdentity({
    name: 'Anna Nowak',
    subjectEmail: 'Anna@Example.PL',
    alternativeEmails: ['anna@example.pl', 'Anna.Nowak@Example.Org'],
    notBefore: new Date('2026-01-01T00:00:00Z'),
    notAfter: new Date('2036-01-01T00:00:00Z'),
  });
  ola = await makeIdentity({ name: 'Ola Kowalska', alternativeEmails: ['ola@example.pl'], serial: 2 });
  curve = await makeIdentity({ name: 'Ewa Elliptic', subjectEmail: 'ewa@example.pl', algorithm: 'ec', serial: 3 });
  authority = await makeIdentity({ name: 'Test Authority', serial: 10 });
  issued = await makeIdentity({ name: 'Jan Wystawiony', alternativeEmails: ['jan@example.pl'], serial: 11, issuer: authority });
}, 60_000);

const failure = async (action: () => unknown): Promise<unknown> => {
  try {
    await action();
  } catch (error) {
    return error;
  }
  return undefined;
};

const reasonOf = async (action: () => unknown): Promise<string | undefined> => {
  const error = await failure(action);
  return error instanceof CryptoError ? error.reason : undefined;
};

describe('certificates', () => {
  it('reads a chain of PEM blocks and a single DER certificate', () => {
    expect(parseCertificates(issued.certificates)).toHaveLength(2);
    expect(parseCertificates(der(anna.certificates))).toHaveLength(1);
  });

  it('refuses text without a certificate and bytes that are not one', () => {
    expect(() => parseCertificates('no certificate here')).toThrow(expect.objectContaining({ reason: 'invalid-key' }));
    expect(() => parseCertificates(new Uint8Array([1, 2, 3]))).toThrow(expect.objectContaining({ reason: 'invalid-key' }));
    const notCertificate = new asn1js.Sequence({ value: [new asn1js.Integer({ value: 1 })] }).toBER(false);
    expect(() => parseCertificates(new Uint8Array(notCertificate))).toThrow(
      expect.objectContaining({ reason: 'invalid-key' }),
    );
  });

  it('lists the addresses of the subject and of the alternative names once, in lower case', () => {
    const [certificate] = parseCertificates(anna.certificates);
    expect(certificateEmails(certificate!).sort()).toEqual(['anna.nowak@example.org', 'anna@example.pl']);
    const [withoutAddress] = parseCertificates(authority.certificates);
    expect(certificateEmails(withoutAddress!)).toEqual([]);
  });

  it('ignores alternative names that are not e-mail addresses', async () => {
    const dns = await makeIdentity({ name: 'Host', alternativeEmails: [] });
    const [certificate] = parseCertificates(dns.certificates);
    const names = new pkijs.AltName({ altNames: [new pkijs.GeneralName({ type: 2, value: 'host.example.pl' })] });
    certificate!.extensions = [
      new pkijs.Extension({
        extnID: '2.5.29.17',
        critical: false,
        extnValue: names.toSchema().toBER(false),
        parsedValue: names,
      }),
    ];
    expect(certificateEmails(certificate!)).toEqual([]);
  });

  it('describes a certificate: owner, validity, algorithm and a stable fingerprint', async () => {
    const summary = await smimeSummary(anna.certificates);
    expect(summary).toMatchObject({
      protocol: 'smime',
      name: 'Anna Nowak',
      algorithm: 'rsa',
      created: '2026-01-01T00:00:00.000Z',
      expires: '2036-01-01T00:00:00.000Z',
    });
    expect(summary.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect((await smimeSummary(der(anna.certificates))).fingerprint).toBe(summary.fingerprint);
    expect((await smimeSummary(curve.certificates)).algorithm).toBe('ecdsa');
    expect((await smimeSummary(curve.certificates)).emails).toEqual(['ewa@example.pl']);
  });

  it('names an unknown key algorithm by its identifier', async () => {
    const [certificate] = parseCertificates(ola.certificates);
    certificate!.subjectPublicKeyInfo.algorithm.algorithmId = '1.3.101.112';
    const pem = pemOf('CERTIFICATE', certificate!.toSchema(true).toBER(false));
    expect((await smimeSummary(pem)).algorithm).toBe('1.3.101.112');
  });

  it('writes any form of a certificate or chain as PEM', () => {
    const pem = certificatePem(der(anna.certificates));
    expect(pem).toMatch(/^-----BEGIN CERTIFICATE-----\n[\s\S]+-----END CERTIFICATE-----\n$/);
    expect(parseCertificates(pem)).toHaveLength(1);
    expect(certificatePem(issued.certificates).match(/BEGIN CERTIFICATE/g)).toHaveLength(2);
  });
});

describe('PKCS#12', () => {
  it('takes the key and the certificates out of a file, the person certificate first', async () => {
    const file = await makePkcs12(issued, { password: 'p12-haslo', chain: [authority.certificate] });
    const contents = await readPkcs12(file, 'p12-haslo');
    expect(contents.privateKey).toMatch(/^-----BEGIN PRIVATE KEY-----/);
    const certificates = parseCertificates(contents.certificates);
    expect(certificates).toHaveLength(2);
    expect(certificateEmails(certificates[0]!)).toEqual(['jan@example.pl']);
    const signature = await smimeSignDetached(text('x'), contents);
    expect((await smimeVerify(signature, text('x'))).valid).toBe(true);
  });

  it('puts the matching certificate first even when the file lists the chain before it', async () => {
    const file = await makePkcs12(authority, { password: 'p12-haslo', chain: [issued.certificate] });
    const contents = await readPkcs12(file, 'p12-haslo');
    const [first] = parseCertificates(contents.certificates);
    expect(certificateEmails(first!)).toEqual([]);
    expect((await smimeSummary(contents.certificates)).name).toBe('Test Authority');
  });

  it('reads a key kept in a plain key bag and a key of an elliptic curve', async () => {
    const plain = await readPkcs12(await makePkcs12(ola, { password: 'x1', plainKey: true }), 'x1');
    expect((await smimeSummary(plain.certificates)).name).toBe('Ola Kowalska');
    const elliptic = await readPkcs12(await makePkcs12(curve, { password: 'x2' }), 'x2');
    const signature = await smimeSignDetached(text('ec'), elliptic);
    expect((await smimeVerify(signature, text('ec'))).valid).toBe(true);
  });

  it('names a wrong file password', async () => {
    const file = await makePkcs12(ola, { password: 'dobre' });
    expect(await reasonOf(() => readPkcs12(file, 'zle'))).toBe('wrong-passphrase');
  });

  it('refuses bytes that are not a PKCS#12 file', async () => {
    expect(await reasonOf(() => readPkcs12(new Uint8Array([1, 2, 3]), 'x'))).toBe('invalid-key');
    const other = new asn1js.Sequence({ value: [new asn1js.Integer({ value: 3 })] }).toBER(false);
    expect(await reasonOf(() => readPkcs12(new Uint8Array(other), 'x'))).toBe('invalid-key');
  });

  it('refuses a file with a key but no certificate, or a certificate but no key', async () => {
    expect(await reasonOf(async () => readPkcs12(await makePkcs12(ola, { password: 'x', omitCertificates: true }), 'x'))).toBe(
      'invalid-key',
    );
    expect(await reasonOf(async () => readPkcs12(await makePkcs12(ola, { password: 'x', omitKey: true }), 'x'))).toBe(
      'invalid-key',
    );
  });

  it('hands over every certificate and the first key when none of them belongs to the key', async () => {
    const mixed = await makePkcs12({ ...ola, certificate: anna.certificate }, { password: 'x' });
    const contents = await readPkcs12(mixed, 'x');
    expect(contents.privateKey).toMatch(/BEGIN PRIVATE KEY/);
    expect((await smimeSummary(contents.certificates)).name).toBe('Anna Nowak');
  });

  it('says a file without a message authentication code is not supported', async () => {
    const file = await makePkcs12(ola, { password: 'x' });
    const pfx = new pkijs.PFX({ schema: asn1js.fromBER(file.slice().buffer).result });
    delete (pfx as { macData?: unknown }).macData;
    const without = new Uint8Array(pfx.toSchema().toBER(false));
    const error = await failure(() => readPkcs12(without, 'x'));
    expect(error).toBeInstanceOf(CryptoError);
    expect((error as CryptoError).reason).toMatch(/unsupported|invalid-key/);
  });
});

describe('signatures', () => {
  it('signs bytes and verifies the signature with the chain it carries', async () => {
    const signature = await smimeSignDetached(text('Treść listu'), issued);
    expect(smimeKind(signature)).toBe('signed-data');
    const verified = await smimeVerify(signature, text('Treść listu'));
    expect(verified.valid).toBe(true);
    expect(verified.emails).toEqual(['jan@example.pl']);
    expect(verified.fingerprint).toBe((await smimeSummary(issued.certificates)).fingerprint);
    expect(parseCertificates(verified.certificates)).toHaveLength(2);
    expect(verified.content).toBeNull();
  });

  it('signs with an elliptic curve key', async () => {
    const signature = await smimeSignDetached(text('ec'), curve);
    const verified = await smimeVerify(signature, text('ec'));
    expect(verified.valid).toBe(true);
    expect(verified.emails).toEqual(['ewa@example.pl']);
  });

  it('does not accept changed content or a signature checked without its content', async () => {
    const signature = await smimeSignDetached(text('oryginał'), anna);
    expect((await smimeVerify(signature, text('podróbka'))).valid).toBe(false);
    const withoutContent = await smimeVerify(signature);
    expect(withoutContent.valid).toBe(false);
    expect(withoutContent.emails).toContain('anna@example.pl');
  });

  it('reports a signature whose certificate is not carried as invalid, without an address', async () => {
    const signature = await smimeSignDetached(text('x'), anna);
    const info = new pkijs.ContentInfo({ schema: asn1js.fromBER(signature.slice().buffer).result });
    const signedData = new pkijs.SignedData({ schema: info.content });
    delete (signedData as { certificates?: unknown }).certificates;
    const stripped = new pkijs.ContentInfo({ contentType: '1.2.840.113549.1.7.2', content: signedData.toSchema(true) });
    const verified = await smimeVerify(new Uint8Array(stripped.toSchema().toBER(false)), text('x'));
    expect(verified).toMatchObject({ valid: false, emails: [], fingerprint: null, certificates: '' });
  });

  it('gives back the content of an opaque signature', async () => {
    const signedData = new pkijs.SignedData({
      version: 1,
      encapContentInfo: new pkijs.EncapsulatedContentInfo({
        eContentType: '1.2.840.113549.1.7.1',
        eContent: new asn1js.OctetString({ valueHex: text('wewnątrz').slice().buffer }),
      }),
      signerInfos: [
        new pkijs.SignerInfo({
          version: 1,
          sid: new pkijs.IssuerAndSerialNumber({
            issuer: anna.certificate.issuer,
            serialNumber: anna.certificate.serialNumber,
          }),
        }),
      ],
      certificates: [anna.certificate],
    });
    await signedData.sign(anna.keys.privateKey, 0, 'SHA-256');
    const blob = new pkijs.ContentInfo({ contentType: '1.2.840.113549.1.7.2', content: signedData.toSchema(true) });
    const verified = await smimeVerify(new Uint8Array(blob.toSchema().toBER(false)));
    expect(verified.valid).toBe(true);
    expect(new TextDecoder().decode(verified.content!)).toBe('wewnątrz');
  });

  it('refuses to sign without a usable certificate or key', async () => {
    expect(await reasonOf(() => smimeSignDetached(text('x'), { certificates: 'nothing', privateKey: anna.privateKey }))).toBe(
      'invalid-key',
    );
    expect(await reasonOf(() => smimeSignDetached(text('x'), { certificates: anna.certificates, privateKey: 'nothing' }))).toBe(
      'invalid-key',
    );
    expect(
      await reasonOf(() => smimeSignDetached(text('x'), { certificates: curve.certificates, privateKey: anna.privateKey })),
    ).toBe('invalid-key');
  });

  it('refuses bytes that are not a signature', async () => {
    expect(await reasonOf(() => smimeVerify(new Uint8Array([9, 9, 9])))).toBe('damaged');
    const enveloped = await smimeEncrypt(text('x'), [anna.certificates]);
    expect(await reasonOf(() => smimeVerify(enveloped))).toBe('damaged');
    const notContentInfo = new asn1js.Sequence({ value: [new asn1js.Integer({ value: 1 })] }).toBER(false);
    expect(await reasonOf(() => smimeVerify(new Uint8Array(notContentInfo)))).toBe('damaged');
  });
});

describe('encryption', () => {
  it('encrypts to several recipients; each of them opens it and a stranger does not', async () => {
    const secret = text('Poufna wiadomość ąęść');
    const enveloped = await smimeEncrypt(secret, [anna.certificates, ola.certificates]);
    expect(smimeKind(enveloped)).toBe('enveloped-data');
    expect(await smimeDecrypt(enveloped, anna)).toEqual(secret);
    expect(await smimeDecrypt(enveloped, ola)).toEqual(secret);
    expect(await reasonOf(() => smimeDecrypt(enveloped, issued))).toBe('not-for-me');
  });

  it('needs at least one recipient and an RSA certificate for each', async () => {
    expect(await reasonOf(() => smimeEncrypt(text('x'), []))).toBe('no-recipient-key');
    expect(await failure(() => smimeEncrypt(text('x'), [curve.certificates]))).toMatchObject({
      reason: 'unsupported',
      detail: ['smime-ec-encryption'],
    });
    expect(await reasonOf(() => smimeEncrypt(text('x'), ['not a certificate']))).toBe('invalid-key');
  });

  it('refuses to open what is not enveloped data or when the identity is unusable', async () => {
    const enveloped = await smimeEncrypt(text('x'), [anna.certificates]);
    const signature = await smimeSignDetached(text('x'), anna);
    expect(await reasonOf(() => smimeDecrypt(signature, anna))).toBe('damaged');
    expect(await reasonOf(() => smimeDecrypt(new Uint8Array([1]), anna))).toBe('damaged');
    expect(await reasonOf(() => smimeDecrypt(enveloped, { certificates: 'nothing', privateKey: anna.privateKey }))).toBe(
      'invalid-key',
    );
    expect(await reasonOf(() => smimeDecrypt(enveloped, { certificates: anna.certificates, privateKey: 'nothing' }))).toBe(
      'invalid-key',
    );
  });
});

describe('kind of a CMS blob', () => {
  it('tells signed data from enveloped data and nothing else', async () => {
    expect(smimeKind(await smimeSignDetached(text('x'), anna))).toBe('signed-data');
    expect(smimeKind(await smimeEncrypt(text('x'), [anna.certificates]))).toBe('enveloped-data');
    const plain = new pkijs.ContentInfo({
      contentType: '1.2.840.113549.1.7.1',
      content: new asn1js.OctetString({ valueHex: text('x').slice().buffer }),
    });
    expect(smimeKind(new Uint8Array(plain.toSchema().toBER(false)))).toBeNull();
    expect(smimeKind(new Uint8Array([0, 1]))).toBeNull();
  });
});

describe('platform crypto', () => {
  it('uses the WebCrypto it is handed for the operations that follow', async () => {
    let calls = 0;
    const counting = new Proxy(globalThis.crypto.subtle, {
      get(target, property) {
        calls += 1;
        const value = Reflect.get(target, property, target) as unknown;
        return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value;
      },
    });
    useWebCrypto({ subtle: counting, getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) } as Crypto);
    try {
      expect(await smimeSummary(anna.certificates)).toMatchObject({ name: 'Anna Nowak' });
      expect(calls).toBeGreaterThan(0);
    } finally {
      useWebCrypto(globalThis.crypto);
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
