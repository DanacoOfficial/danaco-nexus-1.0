// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/protection.ts
// Responsibility:   Implements protection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, EmailBodyPart, EmailBodyStructure } from '@nexus-mail/jmap-client';

/**
 * How the content of a message is protected in transit between the people (ADR-0011): not at all, encrypted with
 * OpenPGP (the MIME form of RFC 3156, or armor inside the text) or encrypted with S/MIME (RFC 8551).
 */
export type Encryption = 'none' | 'pgp-mime' | 'pgp-inline' | 'smime';

/** The kind of signature a message carries; whether it is valid is for the verifier to say. */
export type SignatureKind = 'pgp' | 'smime' | null;

export interface MessageProtection {
  encryption: Encryption;
  signature: SignatureKind;
}

/** The parts of a message the check reads; a copy kept from a list has none of them, so each may be missing. */
type ProtectionFields = Partial<Pick<Email, 'textBody' | 'htmlBody' | 'attachments' | 'bodyValues' | 'preview'>> & {
  bodyStructure?: EmailBodyStructure | null;
  'header:Content-Type:asText'?: string | null;
};

const PGP_ARMOR = /-----BEGIN PGP MESSAGE-----/;
const PGP_SIGNED = /-----BEGIN PGP SIGNED MESSAGE-----/;
const PKCS7 = new Set(['application/pkcs7-mime', 'application/x-pkcs7-mime']);
const PKCS7_SIGNATURE = new Set(['application/pkcs7-signature', 'application/x-pkcs7-signature']);

function walk(part: EmailBodyStructure | null | undefined, visit: (part: EmailBodyPart) => void): void {
  if (!part) return;
  visit(part);
  for (const child of part.subParts ?? []) walk(child, visit);
}

/** Value of a parameter of a Content-Type header, for example `smime-type` in `application/pkcs7-mime; smime-type=signed-data`. */
export function contentTypeParameter(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  const match = new RegExp(`(?:^|;)\\s*${name}\\s*=\\s*(?:"([^"]*)"|([^;\\s]*))`, 'i').exec(header);
  const value = match?.[1] ?? match?.[2];
  return value ? value.toLowerCase() : null;
}

function bodyText(email: Pick<ProtectionFields, 'textBody' | 'htmlBody' | 'bodyValues'>): string {
  // Armor can sit in the plain text or in the HTML of a message that has no plain-text alternative.
  return [...(email.textBody ?? []), ...(email.htmlBody ?? [])]
    .map((part) => (part.partId ? (email.bodyValues?.[part.partId]?.value ?? '') : ''))
    .join('\n');
}

/**
 * Whether the content of a message is encrypted and signed, from its MIME structure and, for armor pasted into
 * the text, from the text. A message whose structure is unknown (a copy kept before the structure was fetched)
 * is judged by the types of its attachments and text parts, which already show PGP/MIME (`application/pgp-encrypted`)
 * and S/MIME (`application/pkcs7-mime`); a copy that lists no parts at all has no content to protect and counts as
 * not encrypted. Callers that must not read protected content (the assistant) rely on this and in addition on armor
 * found in the text.
 */
export function messageProtection(email: ProtectionFields): MessageProtection {
  const types: string[] = [];
  walk(email.bodyStructure, (part) => {
    types.push(part.type.toLowerCase());
  });
  if (types.length === 0) {
    // A copy kept from a list has none of the parts (only the fields of a list entry): then there is nothing to read.
    for (const part of [...(email.attachments ?? []), ...(email.textBody ?? []), ...(email.htmlBody ?? [])]) {
      types.push(part.type.toLowerCase());
    }
  }
  const top = (email.bodyStructure?.type ?? '').toLowerCase();
  const header = email['header:Content-Type:asText'];

  let encryption: Encryption = 'none';
  let signature: SignatureKind = null;

  if (top === 'multipart/encrypted' || types.includes('application/pgp-encrypted')) {
    encryption = 'pgp-mime';
  } else if (types.some((type) => PKCS7.has(type))) {
    // `smime-type` tells enveloped data from an opaque signature; without it the message counts as encrypted.
    const kind = contentTypeParameter(header, 'smime-type');
    if (kind === 'signed-data') signature = 'smime';
    else encryption = 'smime';
  }

  if (top === 'multipart/signed') {
    const protocol = contentTypeParameter(header, 'protocol');
    if (protocol === 'application/pgp-signature' || types.includes('application/pgp-signature')) {
      signature = 'pgp';
    } else if (
      (protocol !== null && PKCS7_SIGNATURE.has(protocol)) ||
      types.some((type) => PKCS7_SIGNATURE.has(type))
    ) {
      signature = 'smime';
    }
  }

  if (encryption === 'none') {
    const text = bodyText(email);
    if (PGP_ARMOR.test(text) || PGP_ARMOR.test(email.preview ?? '')) encryption = 'pgp-inline';
    else if (PGP_SIGNED.test(text)) signature = 'pgp';
  }
  return { encryption, signature };
}

/** True when the content must not be handed to anything that is not the person's own device (the assistant, a search service). */
export function isEncrypted(email: ProtectionFields): boolean {
  return messageProtection(email).encryption !== 'none';
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
