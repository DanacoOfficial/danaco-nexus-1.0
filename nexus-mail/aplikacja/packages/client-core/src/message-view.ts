import type { Email, EmailAddress, EmailBodyPart } from '@nexus-mail/jmap-client';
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
  };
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
