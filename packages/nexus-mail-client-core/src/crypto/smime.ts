// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/smime.ts
// Responsibility:   Implements smime.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import * as asn1js from 'asn1js';
import * as pkijs from 'pkijs';
import { CryptoError, type KeySummary } from './types.js';

/**
 * S/MIME (RFC 8551) on PKIJS: CMS signed data, enveloped data and PKCS#12 import. Certificates are PEM text, the
 * private key is PKCS#8 (PEM), protected like any secret key of this app. The clients carry no trusted roots, so a
 * signature is checked for integrity and for the address of its signer; its chain is reported as unchecked.
 */

const OID = {
  data: '1.2.840.113549.1.7.1',
  signedData: '1.2.840.113549.1.7.2',
  envelopedData: '1.2.840.113549.1.7.3',
  contentType: '1.2.840.113549.1.9.3',
  messageDigest: '1.2.840.113549.1.9.4',
  signingTime: '1.2.840.113549.1.9.5',
  emailAddress: '1.2.840.113549.1.9.1',
  commonName: '2.5.4.3',
  keyBag: '1.2.840.113549.1.12.10.1.1',
  shroudedKeyBag: '1.2.840.113549.1.12.10.1.2',
  certBag: '1.2.840.113549.1.12.10.1.3',
  subjectAltName: '2.5.29.17',
} as const;

/** Lets a platform without a global WebCrypto (the phone) hand PKIJS the implementation it has. */
export function useWebCrypto(webCrypto: Crypto): void {
  pkijs.setEngine('nexus-mail', new pkijs.CryptoEngine({ name: 'nexus-mail', crypto: webCrypto }));
}

const engine = () => pkijs.getCrypto(true);

const toBuffer = (bytes: Uint8Array): ArrayBuffer =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

const hexOf = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');

function base64(buffer: ArrayBuffer): string {
  let text = '';
  for (const byte of new Uint8Array(buffer)) text += String.fromCharCode(byte);
  return btoa(text);
}

function fromBase64(text: string): ArrayBuffer {
  const binary = atob(text.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return toBuffer(bytes);
}

function pem(label: string, der: ArrayBuffer): string {
  const body = base64(der).replace(/(.{64})/g, '$1\n');
  return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----\n`;
}

/** DER bytes of every PEM block of a label in a text, or of the text itself when it is binary DER. */
function pemBlocks(source: string | Uint8Array, label: string): ArrayBuffer[] {
  if (typeof source !== 'string') return [toBuffer(source)];
  const found = [...source.matchAll(new RegExp(`-----BEGIN ${label}-----([\\s\\S]*?)-----END ${label}-----`, 'g'))];
  return found.map((match) => fromBase64(match[1] ?? ''));
}

function certificateOf(der: ArrayBuffer): pkijs.Certificate {
  const parsed = asn1js.fromBER(der);
  if (parsed.offset === -1) throw new CryptoError('invalid-key');
  try {
    return new pkijs.Certificate({ schema: parsed.result });
  } catch {
    throw new CryptoError('invalid-key');
  }
}

/** Certificates of a PEM text (a chain), or of one DER certificate. */
export function parseCertificates(source: string | Uint8Array): pkijs.Certificate[] {
  const blocks = pemBlocks(source, 'CERTIFICATE');
  if (blocks.length === 0) throw new CryptoError('invalid-key');
  return blocks.map(certificateOf);
}

function subjectText(name: pkijs.RelativeDistinguishedNames, oid: string): string {
  // The text of a name attribute is a string (a number is written out); nothing else is a name.
  const value: unknown = name.typesAndValues.find((entry) => entry.type === oid)?.value.valueBlock.value;
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
}

/** Addresses a certificate is issued for: subject alternative names and the e-mail attribute of the subject. */
export function certificateEmails(certificate: pkijs.Certificate): string[] {
  const found = new Set<string>();
  const fromSubject = subjectText(certificate.subject, OID.emailAddress);
  if (fromSubject) found.add(fromSubject.toLowerCase());
  const alternative = certificate.extensions?.find((extension) => extension.extnID === OID.subjectAltName);
  // PKIJS parses the extension into an `AltName`, whose list is `altNames`.
  const names = alternative?.parsedValue as pkijs.AltName | undefined;
  for (const name of names?.altNames ?? []) {
    if (name.type === 1 && typeof name.value === 'string') found.add(name.value.toLowerCase());
  }
  return [...found];
}

async function fingerprintOf(certificate: pkijs.Certificate): Promise<string> {
  return hexOf(await engine().digest('SHA-256', certificate.toSchema(true).toBER(false)));
}

function algorithmOf(certificate: pkijs.Certificate): string {
  const algorithm = certificate.subjectPublicKeyInfo.algorithm.algorithmId;
  const names: Record<string, string> = {
    '1.2.840.113549.1.1.1': 'rsa',
    '1.2.840.10045.2.1': 'ecdsa',
  };
  return names[algorithm] ?? algorithm;
}

/** What a certificate is: addresses, subject name, validity. The first certificate of a chain is the person's own. */
export async function smimeSummary(source: string | Uint8Array): Promise<KeySummary> {
  const [certificate] = parseCertificates(source);
  if (!certificate) throw new CryptoError('invalid-key');
  return {
    protocol: 'smime',
    fingerprint: await fingerprintOf(certificate),
    emails: certificateEmails(certificate),
    name: subjectText(certificate.subject, OID.commonName),
    created: certificate.notBefore.value.toISOString(),
    expires: certificate.notAfter.value.toISOString(),
    algorithm: algorithmOf(certificate),
  };
}

/** A certificate or chain as PEM, whatever form it came in. */
export function certificatePem(source: string | Uint8Array): string {
  return parseCertificates(source)
    .map((certificate) => pem('CERTIFICATE', certificate.toSchema(true).toBER(false)))
    .join('');
}

export interface Pkcs12Contents {
  /** The certificate of the person first, then the rest of the chain, as PEM. */
  certificates: string;
  /** The private key as PKCS#8 PEM (no passphrase: the caller seals it). */
  privateKey: string;
}

/** Opens a PKCS#12 file (`.p12`, `.pfx`) with its password and takes the key and the certificates out of it. */
export async function readPkcs12(file: Uint8Array, password: string): Promise<Pkcs12Contents> {
  const parsed = asn1js.fromBER(toBuffer(file));
  if (parsed.offset === -1) throw new CryptoError('invalid-key');
  const passwordBuffer = new TextEncoder().encode(password).buffer;
  const certificates: pkijs.Certificate[] = [];
  const privateKeys: ArrayBuffer[] = [];
  try {
    const pfx = new pkijs.PFX({ schema: parsed.result });
    await pfx.parseInternalValues({ password: passwordBuffer, checkIntegrity: true });
    const authenticated = pfx.parsedValue?.authenticatedSafe;
    if (!authenticated) throw new CryptoError('invalid-key');
    await authenticated.parseInternalValues({
      safeContents: authenticated.safeContents.map(() => ({ password: passwordBuffer })),
    });
    const opened = authenticated.parsedValue as { safeContents?: { value: pkijs.SafeContents }[] } | undefined;
    const parsedContents = opened?.safeContents ?? [];
    for (const contents of parsedContents) {
      for (const bag of contents.value.safeBags) {
        if (bag.bagId === OID.certBag) {
          const certBag = bag.bagValue as pkijs.CertBag;
          if (certBag.parsedValue instanceof pkijs.Certificate) certificates.push(certBag.parsedValue);
        } else if (bag.bagId === OID.shroudedKeyBag) {
          const shrouded = bag.bagValue as pkijs.PKCS8ShroudedKeyBag;
          // PKIJS marks the method protected; the AuthenticatedSafe calls it the same way for its own bags.
          await (
            shrouded as unknown as { parseInternalValues: (parameters: { password: ArrayBuffer }) => Promise<void> }
          ).parseInternalValues({ password: passwordBuffer });
          const info = shrouded.parsedValue;
          if (info) privateKeys.push(info.toSchema().toBER(false));
        } else if (bag.bagId === OID.keyBag) {
          privateKeys.push((bag.bagValue as pkijs.PrivateKeyInfo).toSchema().toBER(false));
        }
      }
    }
  } catch (error) {
    if (error instanceof CryptoError) throw error;
    throw pkcs12Failure(error);
  }
  if (privateKeys.length === 0 || certificates.length === 0) throw new CryptoError('invalid-key');
  // The person's certificate is the one whose public key belongs to the private key; the rest is chain.
  const ordered = orderBySubject(certificates);
  for (const privateKey of privateKeys) {
    const own = await firstMatching(ordered, pem('PRIVATE KEY', privateKey));
    if (own) {
      return {
        certificates: [own, ...ordered.filter((certificate) => certificate !== own)]
          .map((certificate) => pem('CERTIFICATE', certificate.toSchema(true).toBER(false)))
          .join(''),
        privateKey: pem('PRIVATE KEY', privateKey),
      };
    }
  }
  // No certificate could be matched (a curve the clients do not sign with): the first candidate and the first key.
  return {
    certificates: ordered.map((certificate) => pem('CERTIFICATE', certificate.toSchema(true).toBER(false))).join(''),
    privateKey: pem('PRIVATE KEY', privateKeys[0] ?? new ArrayBuffer(0)),
  };
}

/**
 * What a failed read of a `.p12` means. The library reads only the modern encryption (PBES2). A file written with the
 * old RC2 or 3DES ciphers (the default of OpenSSL 1.x and of some Windows exports) is named as such, so the person
 * converts it instead of looking for a typo in the password.
 */
function pkcs12Failure(error: unknown): CryptoError {
  const text = error instanceof Error ? error.message : String(error);
  if (/integrity.*broken/i.test(text)) return new CryptoError('wrong-passphrase');
  if (/unknown .*algorithm|unsupported|macdata|absent/i.test(text)) return new CryptoError('unsupported', ['p12-legacy']);
  return new CryptoError('invalid-key');
}

/** Whether the private key (PKCS#8 PEM) is the one of the certificate: a signature made with it checks with the certificate. */
async function belongsTo(certificate: pkijs.Certificate, pkcs8Pem: string): Promise<boolean> {
  try {
    const key = await importPrivateKey(pkcs8Pem, certificate, 'sign');
    const rsa = certificate.subjectPublicKeyInfo.algorithm.algorithmId === '1.2.840.113549.1.1.1';
    const publicKey = await engine().importKey(
      'spki',
      certificate.subjectPublicKeyInfo.toSchema().toBER(false),
      rsa ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const algorithm = rsa ? { name: 'RSASSA-PKCS1-v1_5' } : { name: 'ECDSA', hash: 'SHA-256' };
    const probe = new Uint8Array([1, 2, 3, 4]);
    return await engine().verify(algorithm, publicKey, await engine().sign(algorithm, key, probe), probe);
  } catch {
    return false;
  }
}

async function firstMatching(certificates: pkijs.Certificate[], pkcs8Pem: string): Promise<pkijs.Certificate | null> {
  for (const certificate of certificates) if (await belongsTo(certificate, pkcs8Pem)) return certificate;
  return null;
}

/** Leaf first: the certificate that no other certificate of the set is issued by. */
function orderBySubject(certificates: pkijs.Certificate[]): pkijs.Certificate[] {
  const issuers = new Set(certificates.map((certificate) => hexOf(certificate.issuer.toSchema().toBER(false))));
  const leaves = certificates.filter(
    (certificate) => !issuers.has(hexOf(certificate.subject.toSchema().toBER(false))) || certificates.length === 1,
  );
  const rest = certificates.filter((certificate) => !leaves.includes(certificate));
  return [...leaves, ...rest];
}

async function importPrivateKey(pkcs8Pem: string, certificate: pkijs.Certificate, usage: KeyUsage): Promise<CryptoKey> {
  const [der] = pemBlocks(pkcs8Pem, 'PRIVATE KEY');
  if (!der) throw new CryptoError('invalid-key');
  const algorithm = certificate.subjectPublicKeyInfo.algorithm.algorithmId;
  const rsa = algorithm === '1.2.840.113549.1.1.1';
  const hash = 'SHA-256';
  try {
    return await engine().importKey(
      'pkcs8',
      der,
      rsa
        ? usage === 'sign'
          ? { name: 'RSASSA-PKCS1-v1_5', hash }
          : { name: 'RSA-OAEP', hash }
        : { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      [usage],
    );
  } catch {
    throw new CryptoError('invalid-key');
  }
}

type KeyUsage = 'sign' | 'decrypt';

const contentInfoBytes = (info: pkijs.ContentInfo): Uint8Array => new Uint8Array(info.toSchema().toBER(false));

function readContentInfo(bytes: Uint8Array): pkijs.ContentInfo {
  const parsed = asn1js.fromBER(toBuffer(bytes));
  if (parsed.offset === -1) throw new CryptoError('damaged');
  try {
    return new pkijs.ContentInfo({ schema: parsed.result });
  } catch {
    throw new CryptoError('damaged');
  }
}

/**
 * A detached CMS signature (the `smime.p7s` part of a `multipart/signed`) over bytes: SHA-256, with the signing
 * time, carrying the chain of the signer's certificate.
 */
export async function smimeSignDetached(
  data: Uint8Array,
  signer: { certificates: string; privateKey: string },
): Promise<Uint8Array> {
  const chain = parseCertificates(signer.certificates);
  const [leaf] = chain;
  if (!leaf) throw new CryptoError('no-key');
  const key = await importPrivateKey(signer.privateKey, leaf, 'sign');
  // PKIJS signs the signed attributes as they are given; the digest of the content is the one attribute it does not fill in.
  const digest = await engine().digest('SHA-256', toBuffer(data));
  const signedData = new pkijs.SignedData({
    version: 1,
    encapContentInfo: new pkijs.EncapsulatedContentInfo({ eContentType: OID.data }),
    signerInfos: [
      new pkijs.SignerInfo({
        version: 1,
        sid: new pkijs.IssuerAndSerialNumber({ issuer: leaf.issuer, serialNumber: leaf.serialNumber }),
        signedAttrs: new pkijs.SignedAndUnsignedAttributes({
          type: 0,
          attributes: [
            new pkijs.Attribute({ type: OID.contentType, values: [new asn1js.ObjectIdentifier({ value: OID.data })] }),
            new pkijs.Attribute({ type: OID.messageDigest, values: [new asn1js.OctetString({ valueHex: digest })] }),
            new pkijs.Attribute({ type: OID.signingTime, values: [new asn1js.UTCTime({ valueDate: new Date() })] }),
          ],
        }),
      }),
    ],
    certificates: chain,
  });
  await signedData.sign(key, 0, 'SHA-256', toBuffer(data));
  return contentInfoBytes(
    new pkijs.ContentInfo({ contentType: OID.signedData, content: signedData.toSchema(true) }),
  );
}

export interface SmimeVerification {
  valid: boolean;
  /** Addresses of the signer's certificate. */
  emails: string[];
  fingerprint: string | null;
  /** PEM of the certificates that came with the signature (the signer's first), to keep for answering encrypted. */
  certificates: string;
  /** The signed content, for an opaque (`signed-data`) message; empty for a detached signature. */
  content: Uint8Array | null;
}

/** Checks a CMS signature: detached over `data`, or opaque with the content inside. */
export async function smimeVerify(signature: Uint8Array, data?: Uint8Array): Promise<SmimeVerification> {
  const info = readContentInfo(signature);
  if (info.contentType !== OID.signedData) throw new CryptoError('damaged');
  const signedData = new pkijs.SignedData({ schema: info.content });
  let outcome: pkijs.SignedDataVerifyResult;
  try {
    outcome = await signedData.verify({
      signer: 0,
      checkChain: false,
      extendedMode: true,
      ...(data ? { data: toBuffer(data) } : {}),
    });
  } catch (error) {
    const failed = error as { signatureVerified?: boolean; signerCertificate?: pkijs.Certificate | null };
    outcome = {
      date: new Date(),
      code: 0,
      message: String(error),
      signatureVerified: false,
      signerCertificate: failed.signerCertificate ?? null,
      signerCertificateVerified: null,
      timestampSerial: null,
      certificatePath: [],
    };
  }
  const certificate = outcome.signerCertificate ?? signedData.certificates?.find(
    (candidate): candidate is pkijs.Certificate => candidate instanceof pkijs.Certificate,
  ) ?? null;
  const embedded = signedData.encapContentInfo.eContent?.getValue();
  const carried = (signedData.certificates ?? []).filter(
    (candidate): candidate is pkijs.Certificate => candidate instanceof pkijs.Certificate,
  );
  const ordered = certificate ? [certificate, ...carried.filter((other) => other !== certificate)] : carried;
  return {
    certificates: ordered.map((entry) => pem('CERTIFICATE', entry.toSchema(true).toBER(false))).join(''),
    valid: outcome.signatureVerified === true,
    emails: certificate ? certificateEmails(certificate) : [],
    fingerprint: certificate ? await fingerprintOf(certificate) : null,
    content: embedded ? new Uint8Array(embedded) : null,
  };
}

/**
 * Encrypts bytes to the recipients' certificates (CMS enveloped data, AES-256-CBC with the key wrapped by RSA-OAEP
 * for each recipient). The result is the content of an `application/pkcs7-mime; smime-type=enveloped-data` part.
 */
export async function smimeEncrypt(data: Uint8Array, recipients: readonly string[]): Promise<Uint8Array> {
  if (recipients.length === 0) throw new CryptoError('no-recipient-key');
  const envelope = new pkijs.EnvelopedData();
  for (const text of recipients) {
    const [certificate] = parseCertificates(text);
    if (!certificate) throw new CryptoError('invalid-key');
    // Key transport (variant 1) works with RSA certificates; certificates of elliptic curves sign but are not used to encrypt.
    if (certificate.subjectPublicKeyInfo.algorithm.algorithmId !== '1.2.840.113549.1.1.1')
      throw new CryptoError('unsupported', ['smime-ec-encryption']);
    envelope.addRecipientByCertificate(certificate, { oaepHashAlgorithm: 'SHA-256' }, 1, engine());
  }
  await envelope.encrypt({ name: 'AES-CBC', length: 256 } as Algorithm, toBuffer(data));
  return contentInfoBytes(new pkijs.ContentInfo({ contentType: OID.envelopedData, content: envelope.toSchema() }));
}

/** Opens CMS enveloped data with one of the person's certificates and its private key. */
export async function smimeDecrypt(
  enveloped: Uint8Array,
  own: { certificates: string; privateKey: string },
): Promise<Uint8Array> {
  const info = readContentInfo(enveloped);
  if (info.contentType !== OID.envelopedData) throw new CryptoError('damaged');
  const envelope = new pkijs.EnvelopedData({ schema: info.content });
  const [leaf] = parseCertificates(own.certificates);
  if (!leaf) throw new CryptoError('no-key');
  const [der] = pemBlocks(own.privateKey, 'PRIVATE KEY');
  if (!der) throw new CryptoError('invalid-key');
  for (let index = 0; index < envelope.recipientInfos.length; index += 1) {
    try {
      const plain = await envelope.decrypt(index, { recipientCertificate: leaf, recipientPrivateKey: der });
      return new Uint8Array(plain);
    } catch {
      // This recipient entry is for somebody else (or another key); try the next one.
    }
  }
  throw new CryptoError('not-for-me');
}

/** The type of the content info of a CMS blob: `signed-data` or `enveloped-data`, null when it is neither. */
export function smimeKind(bytes: Uint8Array): 'signed-data' | 'enveloped-data' | null {
  try {
    const { contentType } = readContentInfo(bytes);
    if (contentType === OID.signedData) return 'signed-data';
    return contentType === OID.envelopedData ? 'enveloped-data' : null;
  } catch {
    return null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
