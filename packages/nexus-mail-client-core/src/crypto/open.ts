// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/open.ts
// Responsibility:   Implements open.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import PostalMime from 'postal-mime';
import {
  bytesOf,
  decodedBody,
  headerParameter,
  mediaType,
  parseEntity,
  splitMultipart,
  textOf,
  type ParsedEntity,
} from './mime.js';
import {
  pgpDecrypt,
  pgpKeyIds,
  pgpSummary,
  pgpVerifyCleartext,
  pgpVerifyDetached,
  type PgpSignatureResult,
  type SecretKeyInput,
} from './pgp.js';
import { smimeDecrypt, smimeKind, smimeVerify, type SmimeVerification } from './smime.js';
import {
  CryptoError,
  NO_SIGNATURE,
  type OpenedAttachment,
  type OpenedContent,
  type Protocol,
  type SignatureReport,
} from './types.js';

/**
 * Opens a protected message on this device: decrypts it, checks its signature and returns the content that
 * was inside. Nothing leaves the device (ADR-0011): the keys come from the key ring of the person and the
 * result is for the screen, not for a service.
 */

export interface OpenContext {
  /** Address in the From header, to say whether a signature is the sender's. */
  sender: string | null;
  /** OpenPGP: the secret keys that may open the message, each with its passphrase. */
  pgpSecrets: () => Promise<SecretKeyInput[]>;
  /** OpenPGP: public keys that may have signed (the sender's, the person's own). */
  pgpSigners: () => string[];
  /** S/MIME: the identities that may open the message, with the private key already opened. */
  smimeIdentities: () => Promise<{ certificates: string; privateKey: string }[]>;
  /** S/MIME: whether a certificate is one already known for the address, the first one seen, or a different one. */
  smimeTrust?: (email: string | null, fingerprint: string | null) => 'known' | 'new' | 'changed';
  /** Called with a certificate chain found in a signature, so the ring can keep it for answering encrypted. */
  learnedCertificate?: (email: string, certificates: string) => void;
}

interface Found {
  /** The entity that carries the content (after decryption), as bytes. */
  inner: Uint8Array;
  protocol: Protocol | null;
  encrypted: boolean;
  signature: SignatureReport;
}

const same = (a: string | null, b: string | null): boolean => (a ?? '').toLowerCase() === (b ?? '').toLowerCase();

function reportOf(
  protocol: Protocol,
  state: SignatureReport['state'],
  signer: string | null,
  signerEmail: string | null,
  sender: string | null,
): SignatureReport {
  return {
    state,
    protocol,
    signer,
    signerEmail,
    differsFromSender: state === 'valid' && signerEmail !== null && sender !== null && !same(signerEmail, sender),
    chainUnchecked: protocol === 'smime',
  };
}

/**
 * The report of an S/MIME signature. The clients check no chain, so a certificate anybody can make for any address is
 * only believed when it is the one already known for that address, or the first one seen (trust on first use); a
 * different certificate for an address that has one is reported as an unknown key, not as a valid signature.
 */
function smimeReport(verified: SmimeVerification, context: OpenContext): SignatureReport {
  const email = verified.emails.find((entry) => same(entry, context.sender)) ?? verified.emails[0] ?? null;
  if (!verified.valid) return reportOf('smime', 'invalid', verified.fingerprint, email, context.sender);
  const trust = context.smimeTrust?.(email, verified.fingerprint) ?? 'new';
  return reportOf('smime', trust === 'changed' ? 'unknown-key' : 'valid', verified.fingerprint, email, context.sender);
}

/** A key that may have signed: its key IDs (with subkeys) and the addresses it is issued for. */
interface Signer {
  ids: string[];
  emails: string[];
}

function pgpReport(results: readonly PgpSignatureResult[], context: OpenContext, signers: readonly Signer[]): SignatureReport {
  if (results.length === 0) return NO_SIGNATURE;
  const good = results.find((result) => result.valid);
  if (good) {
    // The address is the one of the key that really made the signature, not of any key that was only offered.
    const signer = signers.find((entry) => entry.ids.includes(good.keyId));
    const email = signer?.emails.find((entry) => same(entry, context.sender)) ?? signer?.emails[0] ?? null;
    return reportOf('openpgp', 'valid', good.keyId, email, context.sender);
  }
  // A signature that cannot be checked for lack of the key is not an invalid one.
  const unknown = results.every((result) => result.unknownKey === true);
  return reportOf('openpgp', unknown ? 'unknown-key' : 'invalid', results[0]?.keyId ?? null, null, context.sender);
}

async function signerEmailsOf(context: OpenContext): Promise<Signer[]> {
  const signers: Signer[] = [];
  for (const key of context.pgpSigners()) {
    signers.push({ ids: await pgpKeyIds(key), emails: (await pgpSummary(key)).emails });
  }
  return signers;
}

async function openSmimeEntity(entity: ParsedEntity, context: OpenContext, depth: number): Promise<Found> {
  const body = decodedBody(entity);
  const kind = smimeKind(body);
  if (kind === 'enveloped-data') {
    const identities = await context.smimeIdentities();
    let plain: Uint8Array | null = null;
    for (const identity of identities) {
      try {
        plain = await smimeDecrypt(body, identity);
        break;
      } catch (error) {
        if (!(error instanceof CryptoError) || error.reason !== 'not-for-me') throw error;
      }
    }
    if (!plain) throw new CryptoError(identities.length === 0 ? 'no-key' : 'not-for-me');
    const inner = await openEntity(plain, context, depth + 1);
    return { ...inner, protocol: 'smime', encrypted: true };
  }
  if (kind === 'signed-data') {
    // An opaque signature: the content is inside the signature.
    const verified = await smimeVerify(body);
    const content = verified.content ?? new Uint8Array(0);
    const signature = smimeReport(verified, context);
    if (signature.state === 'valid' && signature.signerEmail) context.learnedCertificate?.(signature.signerEmail, verified.certificates);
    return { inner: content, protocol: 'smime', encrypted: false, signature };
  }
  throw new CryptoError('damaged');
}

async function openEntity(raw: Uint8Array, context: OpenContext, depth = 0): Promise<Found> {
  if (depth > 4) throw new CryptoError('damaged');
  const entity = parseEntity(raw);
  const type = mediaType(entity.headers.get('content-type'));
  const contentType = entity.headers.get('content-type');

  if (type === 'multipart/encrypted' && headerParameter(contentType ?? undefined, 'protocol')?.toLowerCase() === 'application/pgp-encrypted') {
    const boundary = headerParameter(contentType ?? undefined, 'boundary');
    const parts = boundary ? splitMultipart(entity.body, boundary) : [];
    const armored = parts[1] ? textOf(decodedBody(parseEntity(parts[1]))) : '';
    if (!armored) throw new CryptoError('damaged');
    const decrypted = await pgpDecrypt({
      armored,
      secrets: await context.pgpSecrets(),
      verifyWith: context.pgpSigners(),
    });
    const emails = await signerEmailsOf(context);
    return {
      inner: decrypted.data,
      protocol: 'openpgp',
      encrypted: true,
      signature: pgpReport(decrypted.signatures, context, emails),
    };
  }

  if (type === 'multipart/signed') {
    const boundary = headerParameter(contentType ?? undefined, 'boundary');
    const protocol = (headerParameter(contentType ?? undefined, 'protocol') ?? '').toLowerCase();
    const parts = boundary ? splitMultipart(entity.body, boundary) : [];
    const [signed, signaturePart] = parts;
    if (!signed || !signaturePart) throw new CryptoError('damaged');
    const signatureEntity = parseEntity(signaturePart);
    if (protocol === 'application/pgp-signature') {
      const results = await pgpVerifyDetached({
        data: signed,
        signature: textOf(decodedBody(signatureEntity)),
        keys: context.pgpSigners(),
      });
      const inner = await openEntity(signed, context, depth + 1).catch(() => null);
      return {
        inner: inner?.inner ?? signed,
        protocol: 'openpgp',
        encrypted: inner?.encrypted ?? false,
        signature: pgpReport(results, context, await signerEmailsOf(context)),
      };
    }
    if (protocol === 'application/pkcs7-signature' || protocol === 'application/x-pkcs7-signature') {
      const verified = await smimeVerify(decodedBody(signatureEntity), signed);
      const signature = smimeReport(verified, context);
      if (signature.state === 'valid' && signature.signerEmail) context.learnedCertificate?.(signature.signerEmail, verified.certificates);
      const inner = await openEntity(signed, context, depth + 1).catch(() => null);
      return {
        inner: inner?.inner ?? signed,
        protocol: 'smime',
        encrypted: inner?.encrypted ?? false,
        signature,
      };
    }
    return { inner: signed, protocol: null, encrypted: false, signature: NO_SIGNATURE };
  }

  if (type === 'application/pkcs7-mime' || type === 'application/x-pkcs7-mime') {
    return openSmimeEntity(entity, context, depth);
  }

  return { inner: raw, protocol: null, encrypted: false, signature: NO_SIGNATURE };
}

async function contentOf(inner: Uint8Array): Promise<Pick<OpenedContent, 'text' | 'html' | 'attachments'>> {
  const parsed = await PostalMime.parse(inner);
  const attachments: OpenedAttachment[] = parsed.attachments.map((attachment) => ({
    name: attachment.filename ?? 'attachment',
    type: attachment.mimeType,
    bytes:
      typeof attachment.content === 'string'
        ? bytesOf(attachment.content)
        : new Uint8Array(attachment.content),
    cid: attachment.contentId ? attachment.contentId.replace(/^<|>$/g, '') : null,
  }));
  return { text: parsed.text ?? '', html: parsed.html ?? null, attachments };
}

/** Opens a received message from its source (RFC 5322 bytes); null when nothing in it is protected. */
export async function openProtectedMessage(raw: Uint8Array, context: OpenContext): Promise<OpenedContent | null> {
  const found = await openEntity(raw, context);
  if (found.protocol === null) return null;
  return {
    ...(await contentOf(found.inner)),
    signature: found.signature,
    protocol: found.protocol,
    encrypted: found.encrypted,
  };
}

/** An inline OpenPGP message in the text of a message (`-----BEGIN PGP MESSAGE-----`), opened the same way. */
export async function openInlinePgp(text: string, context: OpenContext): Promise<OpenedContent | null> {
  const begin = text.indexOf('-----BEGIN PGP MESSAGE-----');
  if (begin >= 0) {
    const end = text.indexOf('-----END PGP MESSAGE-----', begin);
    const armored = text.slice(begin, end < 0 ? undefined : end + '-----END PGP MESSAGE-----'.length);
    const decrypted = await pgpDecrypt({
      armored,
      secrets: await context.pgpSecrets(),
      verifyWith: context.pgpSigners(),
    });
    return {
      text: textOf(decrypted.data),
      html: null,
      attachments: [],
      signature: pgpReport(decrypted.signatures, context, await signerEmailsOf(context)),
      protocol: 'openpgp',
      encrypted: true,
    };
  }
  if (text.includes('-----BEGIN PGP SIGNED MESSAGE-----')) {
    const verified = await pgpVerifyCleartext(text, context.pgpSigners());
    return {
      text: verified.text,
      html: null,
      attachments: [],
      signature: pgpReport(verified.signatures, context, await signerEmailsOf(context)),
      protocol: 'openpgp',
      encrypted: false,
    };
  }
  return null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
