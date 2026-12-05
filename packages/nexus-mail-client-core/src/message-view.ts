// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/message-view.ts
// Responsibility:   Implements message-view.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { parseAuthenticationResults, senderWarnings, type SenderWarning } from '@nexus-mail/domain';
import type { Email, EmailAddress, EmailBodyPart } from '@nexus-mail/jmap-client';
import { type Encryption, messageProtection, type SignatureKind } from '@nexus-mail/domain';
import { toBase64 } from './bytes.js';

export interface AttachmentView {
  blobId: string;
  name: string;
  type: string;
  size: number;
  /** Content-ID of an inline part, without angle brackets. */
  cid: string | null;
}

/** An opened message in the shape the readers of both apps render. */
export interface MessageView {
  id: string;
  /** The whole message as an RFC 5322 blob: the source and the `.eml` file; empty for a message read from a file. */
  blobId: string;
  /** Size of the whole message in bytes (0 for a message read from a file). */
  size: number;
  threadId: string;
  subject: string | null;
  from: EmailAddress | null;
  to: EmailAddress[];
  cc: EmailAddress[];
  replyTo: EmailAddress[];
  receivedAt: string;
  sentAt: string | null;
  text: string;
  html: string | null;
  attachments: AttachmentView[];
  inline: AttachmentView[];
  messageId: string[];
  references: string[];
  keywords: Record<string, true>;
  mailboxIds: Record<string, true>;
  /** Reasons to distrust the sender (failed DMARC, a name that shows another address, a foreign reply address). */
  senderWarnings: SenderWarning[];
  /** The importance the sender marked the message with; null for an ordinary message. */
  importance: 'high' | 'low' | null;
  /** The sender asked for a read receipt and none was sent yet. */
  receiptRequested: boolean;
  /** How the content is protected between the people; stays as it was when the content is decrypted on this device. */
  encryption: Encryption;
  signature: SignatureKind;
  /** The Autocrypt header: the key the sender offers for answering encrypted. */
  autocrypt: string | null;
}

const contentId = (cid: string) => cid.replace(/^<|>$/g, '');

function partsText(parts: readonly EmailBodyPart[], email: Pick<Email, 'bodyValues'>): string {
  return parts
    .flatMap((part) => (part.partId ? [email.bodyValues[part.partId]?.value] : []))
    .filter((value): value is string => value !== undefined)
    .join('\n');
}

function attachmentView(part: EmailBodyPart): AttachmentView | null {
  if (!part.blobId) return null;
  return {
    blobId: part.blobId,
    name: part.name ?? 'attachment',
    type: part.type,
    size: part.size,
    cid: part.cid ? contentId(part.cid) : null,
  };
}

export function toMessageView(email: Email): MessageView {
  const html = email.htmlBody.filter((part) => part.type === 'text/html');
  const all = email.attachments.flatMap((part) => {
    const view = attachmentView(part);
    return view ? [{ view, inline: part.disposition === 'inline' && view.cid !== null }] : [];
  });
  const plain = partsText(email.textBody, email);
  return {
    id: email.id,
    blobId: email.blobId,
    size: email.size,
    threadId: email.threadId,
    subject: email.subject,
    from: email.from?.[0] ?? null,
    to: email.to ?? [],
    cc: email.cc ?? [],
    replyTo: email.replyTo ?? [],
    receivedAt: email.receivedAt,
    sentAt: email.sentAt,
    text: plain || email.preview,
    html: html.length > 0 ? partsText(html, email) : null,
    attachments: all.filter((entry) => !entry.inline).map((entry) => entry.view),
    inline: all.filter((entry) => entry.inline).map((entry) => entry.view),
    messageId: email.messageId ?? [],
    references: email.references ?? [],
    keywords: email.keywords,
    mailboxIds: email.mailboxIds,
    senderWarnings: senderWarnings({
      from: email.from,
      replyTo: email.replyTo,
      authentication: parseAuthenticationResults(email['header:Authentication-Results:asText:all']),
    }),
    importance: importanceOf(email),
    receiptRequested:
      Boolean(email['header:Disposition-Notification-To:asText']) && !email.keywords['$mdnsent'],
    ...messageProtection(email),
    autocrypt: email['header:Autocrypt:asText'] ?? null,
  };
}

function importanceOf(email: Email): 'high' | 'low' | null {
  const text = (email['header:Importance:asText'] ?? '').trim().toLowerCase();
  if (text === 'high' || text === 'low') return text;
  const priority = Number.parseInt((email['header:X-Priority:asText'] ?? '').trim(), 10);
  if (priority === 1 || priority === 2) return 'high';
  if (priority === 4 || priority === 5) return 'low';
  return null;
}

/** Inline images referenced by the HTML, as `data:` URIs: a sandboxed frame has no credentials to download them itself. */
export async function inlineImageSources(
  view: Pick<MessageView, 'inline' | 'attachments'>,
  html: string,
  download: (attachment: AttachmentView) => Promise<Uint8Array>,
  limitBytes = 10 * 1024 * 1024,
): Promise<Map<string, string>> {
  const sources = new Map<string, string>();
  const referenced = html.toLowerCase();
  let total = 0;
  for (const attachment of [...view.inline, ...view.attachments]) {
    if (!attachment.cid || !attachment.type.startsWith('image/')) continue;
    if (sources.has(attachment.cid) || !referenced.includes(`cid:${attachment.cid.toLowerCase()}`)) continue;
    if (total + attachment.size > limitBytes) continue;
    const bytes = await download(attachment);
    total += bytes.length;
    sources.set(attachment.cid, `data:${attachment.type};base64,${toBase64(bytes)}`);
  }
  return sources;
}

export function displayName(address: EmailAddress | null): string {
  return address ? address.name || address.email : '';
}

/** Plain-text body shown as HTML: line breaks kept, bare links clickable. */
export function textToHtml(text: string): string {
  const escaped = text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
  const linked = escaped.replace(/\bhttps?:\/\/[^\s<]+/g, (url) => `<a href="${url}">${url}</a>`);
  return `<div style="white-space:pre-wrap">${linked}</div>`;
}

/** File name that is safe to write to disk: no separators, no control characters, no leading dots. */
export function safeFileName(name: string): string {
  const cleaned = Array.from(name, (character) => (character.charCodeAt(0) < 32 ? '_' : character))
    .join('')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/^\.+/, '')
    .trim();
  return (cleaned || 'attachment').slice(0, 120);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
