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
  pgpSummary,
  pgpVerifyCleartext,
  pgpVerifyDetached,
  type PgpSignatureResult,
  type SecretKeyInput,
} from './pgp.js';
import { smimeDecrypt, smimeKind, smimeVerify } from './smime.js';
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

function pgpReport(results: readonly PgpSignatureResult[], context: OpenContext, signerEmails: string[]): SignatureReport {
  if (results.length === 0) return NO_SIGNATURE;
  const good = results.find((result) => result.valid);
  const email = signerEmails.find((entry) => same(entry, context.sender)) ?? signerEmails[0] ?? null;
  if (good) return reportOf('openpgp', 'valid', good.keyId, email, context.sender);
  // A signature that cannot be checked for lack of the key is not an invalid one.
  return reportOf('openpgp', context.pgpSigners().length === 0 ? 'unknown-key' : 'invalid', results[0]?.keyId ?? null, null, context.sender);
}

async function signerEmailsOf(context: OpenContext): Promise<string[]> {
  const emails: string[] = [];
  for (const key of context.pgpSigners()) emails.push(...(await pgpSummary(key)).emails);
  return emails;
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
    if (verified.valid && verified.emails[0]) context.learnedCertificate?.(verified.emails[0], verified.certificates);
    return {
      inner: content,
      protocol: 'smime',
      encrypted: false,
      signature: reportOf('smime', verified.valid ? 'valid' : 'invalid', verified.fingerprint, verified.emails[0] ?? null, context.sender),
    };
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
      if (verified.valid && verified.emails[0]) context.learnedCertificate?.(verified.emails[0], verified.certificates);
      const inner = await openEntity(signed, context, depth + 1).catch(() => null);
      return {
        inner: inner?.inner ?? signed,
        protocol: 'smime',
        encrypted: inner?.encrypted ?? false,
        signature: reportOf('smime', verified.valid ? 'valid' : 'invalid', verified.fingerprint, verified.emails[0] ?? null, context.sender),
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
