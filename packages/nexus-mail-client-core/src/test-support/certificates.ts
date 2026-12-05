// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/test-support/certificates.ts
// Responsibility:   Implements certificates.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as asn1js from 'asn1js';
import * as pkijs from 'pkijs';

/**
 * Throw-away X.509 certificates, keys and PKCS#12 files for the S/MIME tests. Everything is generated when a test
 * runs; nothing here is a real credential.
 */

export type TestAlgorithm = 'rsa' | 'ec';

export interface TestIdentity {
  /** Certificate chain as PEM, leaf first. */
  certificates: string;
  /** Private key as PKCS#8 PEM. */
  privateKey: string;
  certificate: pkijs.Certificate;
  keys: CryptoKeyPair;
}

export interface IdentityOptions {
  name: string;
  /** Written to the e-mail attribute of the subject. */
  subjectEmail?: string;
  /** Written to the subject alternative names. */
  alternativeEmails?: string[];
  algorithm?: TestAlgorithm;
  notBefore?: Date;
  notAfter?: Date;
  serial?: number;
  /** Signs the certificate with this issuer instead of itself. */
  issuer?: TestIdentity;
}

const subtle = (): SubtleCrypto => globalThis.crypto.subtle;

const base64 = (buffer: ArrayBuffer): string => {
  let text = '';
  for (const byte of new Uint8Array(buffer)) text += String.fromCharCode(byte);
  return btoa(text);
};

export const pemOf = (label: string, der: ArrayBuffer): string =>
  `-----BEGIN ${label}-----\n${base64(der).replace(/(.{64})/g, '$1\n')}\n-----END ${label}-----\n`;

export async function generateKeys(algorithm: TestAlgorithm): Promise<CryptoKeyPair> {
  if (algorithm === 'ec') {
    return subtle().generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  }
  return subtle().generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
}

function nameOf(commonName: string, email?: string): pkijs.RelativeDistinguishedNames {
  const name = new pkijs.RelativeDistinguishedNames();
  name.typesAndValues.push(
    new pkijs.AttributeTypeAndValue({ type: '2.5.4.3', value: new asn1js.Utf8String({ value: commonName }) }),
  );
  if (email) {
    name.typesAndValues.push(
      new pkijs.AttributeTypeAndValue({ type: '1.2.840.113549.1.9.1', value: new asn1js.IA5String({ value: email }) }),
    );
  }
  return name;
}

/** A certificate with its keys; self-signed unless an issuer is given. */
export async function makeIdentity(options: IdentityOptions): Promise<TestIdentity> {
  const keys = await generateKeys(options.algorithm ?? 'rsa');
  const certificate = new pkijs.Certificate();
  certificate.version = 2;
  certificate.serialNumber = new asn1js.Integer({ value: options.serial ?? 1 });
  certificate.subject = nameOf(options.name, options.subjectEmail);
  certificate.issuer = options.issuer ? options.issuer.certificate.subject : certificate.subject;
  certificate.notBefore.value = options.notBefore ?? new Date(Date.now() - 24 * 3600 * 1000);
  certificate.notAfter.value = options.notAfter ?? new Date(Date.now() + 365 * 24 * 3600 * 1000);
  certificate.extensions = [];
  if (options.alternativeEmails && options.alternativeEmails.length > 0) {
    const names = new pkijs.AltName({
      altNames: options.alternativeEmails.map((value) => new pkijs.GeneralName({ type: 1, value })),
    });
    certificate.extensions.push(
      new pkijs.Extension({
        extnID: '2.5.29.17',
        critical: false,
        extnValue: names.toSchema().toBER(false),
        parsedValue: names,
      }),
    );
  }
  await certificate.subjectPublicKeyInfo.importKey(keys.publicKey);
  await certificate.sign(options.issuer ? options.issuer.keys.privateKey : keys.privateKey, 'SHA-256');
  const chain = [certificate, ...(options.issuer ? [options.issuer.certificate] : [])];
  return {
    certificates: chain.map((entry) => pemOf('CERTIFICATE', entry.toSchema(true).toBER(false))).join(''),
    privateKey: pemOf('PRIVATE KEY', await subtle().exportKey('pkcs8', keys.privateKey)),
    certificate,
    keys,
  };
}

export interface Pkcs12Options {
  password: string;
  /** Store the key as a plain key bag instead of the encrypted (shrouded) one. */
  plainKey?: boolean;
  /** Other certificates carried next to the person's own (a chain). */
  chain?: pkijs.Certificate[];
  omitKey?: boolean;
  omitCertificates?: boolean;
}

/** A PKCS#12 file holding the identity: key bag encrypted with PBES2, integrity checked with a password-based MAC. */
export async function makePkcs12(identity: TestIdentity, options: Pkcs12Options): Promise<Uint8Array> {
  const password = new TextEncoder().encode(options.password).buffer;
  const pkcs8 = new pkijs.PrivateKeyInfo({
    schema: asn1js.fromBER(await subtle().exportKey('pkcs8', identity.keys.privateKey)).result,
  });
  const bags: pkijs.SafeBag[] = [];
  if (!options.omitCertificates) {
    for (const certificate of [identity.certificate, ...(options.chain ?? [])]) {
      bags.push(
        new pkijs.SafeBag({
          bagId: '1.2.840.113549.1.12.10.1.3',
          bagValue: new pkijs.CertBag({
            certId: '1.2.840.113549.1.9.22.1',
            certValue: new asn1js.OctetString({ valueHex: certificate.toSchema().toBER(false) }),
            parsedValue: certificate,
          }),
        }),
      );
    }
  }
  const keyBags: pkijs.SafeBag[] = [];
  if (!options.omitKey) {
    if (options.plainKey) {
      keyBags.push(new pkijs.SafeBag({ bagId: '1.2.840.113549.1.12.10.1.1', bagValue: pkcs8 }));
    } else {
      const shrouded = new pkijs.PKCS8ShroudedKeyBag({ parsedValue: pkcs8 });
      await shrouded.makeInternalValues({
        password,
        contentEncryptionAlgorithm: { name: 'AES-CBC', length: 256 } as AesCbcParams & AesDerivedKeyParams,
        hmacHashAlgorithm: 'SHA-256',
        iterationCount: 2048,
      });
      keyBags.push(new pkijs.SafeBag({ bagId: '1.2.840.113549.1.12.10.1.2', bagValue: shrouded }));
    }
  }
  const safeContents = [bags, keyBags]
    .filter((list) => list.length > 0)
    .map((safeBags) => ({ privacyMode: 0, value: new pkijs.SafeContents({ safeBags }) }));
  const authenticatedSafe = new pkijs.AuthenticatedSafe({ parsedValue: { safeContents } });
  const pfx = new pkijs.PFX({ version: 3, parsedValue: { authenticatedSafe, integrityMode: 0 } });
  await authenticatedSafe.makeInternalValues({ safeContents: safeContents.map(() => ({})) });
  await pfx.makeInternalValues({
    password,
    iterations: 2048,
    pbkdf2HashAlgorithm: 'SHA-256',
    hmacHashAlgorithm: 'SHA-256',
  });
  return new Uint8Array(pfx.toSchema().toBER(false));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
