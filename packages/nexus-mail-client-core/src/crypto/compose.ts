// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/compose.ts
// Responsibility:   Implements compose.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { formatAddress, parseAddressList } from '@nexus-mail/domain';
import type { Identity } from '@nexus-mail/jmap-client';
import type { ComposeFields } from '../composer.js';
import type { ProtectedMessage } from '../compose-session.js';
import { type ContentFile, encodeWords, type Header } from './mime.js';
import type { CryptoService } from './service.js';
import { CryptoError } from './types.js';

/**
 * An address for a header of the protected message. The server cannot encode it for us (the message is built here), so a
 * name with letters beyond ASCII goes as an encoded word (RFC 2047), as mail servers and older readers expect.
 */
function headerAddress(address: Parameters<typeof formatAddress>[0]): string {
  if (!address.name || /^[\x20-\x7e]*$/.test(address.name)) return formatAddress(address);
  return `${encodeWords(address.name)} <${address.email}>`;
}

/**
 * Makes the `protect` step of a compose session: turns the form into the protected message (ADR-0096). The bytes of
 * attachments and pictures are fetched from the account because they must travel inside the encrypted part.
 */
export function sessionProtector(deps: {
  service: CryptoService;
  identities: () => readonly Identity[];
  /** The bytes of a blob of the account (an uploaded attachment). */
  loadBlob: (blobId: string) => Promise<Uint8Array>;
  newMessageId?: (domain: string) => string;
}): (fields: ComposeFields, mode: 'draft' | 'send') => Promise<ProtectedMessage | null> {
  // The draft is protected again at every autosave; an attachment is fetched once, not at every keystroke pause.
  const blobs = new Map<string, Uint8Array>();
  const blob = async (blobId: string): Promise<Uint8Array> => {
    const known = blobs.get(blobId);
    if (known) return known;
    const bytes = await deps.loadBlob(blobId);
    blobs.set(blobId, bytes);
    return bytes;
  };
  return async (fields, mode) => {
    const chosen = fields.protection;
    if (!chosen || (!chosen.encrypt && !chosen.sign)) return null;
    // A draft that is not encrypted has nothing to hide, and signing waits for the moment of sending.
    if (mode === 'draft' && !chosen.encrypt) return null;
    const identity = deps.identities().find((entry) => entry.id === fields.identityId);
    // Never fall back to the plain form for a message that was to be protected.
    if (!identity) throw new CryptoError('no-key');
    const to = parseAddressList(fields.to).valid;
    const cc = parseAddressList(fields.cc).valid;
    const bcc = parseAddressList(fields.bcc).valid;
    const replyTo = parseAddressList(fields.replyTo ?? '').valid;
    const files: ContentFile[] = [];
    for (const attachment of fields.attachments) {
      files.push({ name: attachment.name, type: attachment.type, bytes: await blob(attachment.blobId) });
    }
    for (const image of fields.inlineImages ?? []) {
      files.push({ name: image.name, type: image.type, bytes: await blob(image.blobId), cid: image.cid });
    }
    const autocrypt = await deps.service.autocryptFor(identity.email);
    const domain = identity.email.slice(identity.email.lastIndexOf('@') + 1);
    const extra: Header[] = [
      ...(autocrypt ? ([['Autocrypt', autocrypt]] as Header[]) : []),
      ...(replyTo.length > 0 ? ([['Reply-To', replyTo.map(headerAddress).join(', ')]] as Header[]) : []),
      ...(fields.importance && fields.importance !== 'normal' ? ([['Importance', fields.importance]] as Header[]) : []),
      ...(fields.readReceipt ? ([['Disposition-Notification-To', identity.email]] as Header[]) : []),
    ];
    const effective = mode === 'draft' ? { ...chosen, sign: false } : chosen;
    const message = await deps.service.protect(
      {
        headers: {
          from: headerAddress({ name: identity.name, email: identity.email }),
          to: to.map(headerAddress),
          cc: cc.map(headerAddress),
          subject: fields.subject,
          messageId: (deps.newMessageId ?? ((host: string) => `<${crypto.randomUUID()}@${host}>`))(domain),
          inReplyTo: fields.inReplyTo,
          references: fields.references,
          extra,
        },
        content: { text: fields.text, html: fields.html ?? null, files },
      },
      effective,
      {
        sender: identity.email,
        recipients: [...to, ...cc, ...bcc].map((address) => address.email),
        draft: mode === 'draft',
      },
    );
    return { message, from: identity.email, recipients: [...to, ...cc, ...bcc].map((address) => address.email) };
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
