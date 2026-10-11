import type { AttachmentView, MessageView } from '@nexus-mail/client-core';
import PostalMime, { type Address } from 'postal-mime';

/** A message read from an `.eml` file: shown like any other, with its attachments held in memory. */
export interface OpenedEml {
  view: MessageView;
  /** Bytes of each attachment, by the synthetic blob id used in `view`. */
  attachmentBytes: Map<string, Uint8Array>;
}

function mailboxes(list: Address[] | undefined): { name: string | null; email: string }[] {
  return (list ?? []).flatMap((entry) =>
    'address' in entry && entry.address ? [{ name: entry.name || null, email: entry.address }] : [],
  );
}

function bytesOf(content: ArrayBuffer | Uint8Array | string): Uint8Array {
  if (typeof content === 'string') return new TextEncoder().encode(content);
  return content instanceof Uint8Array ? content : new Uint8Array(content);
}

const contentId = (cid: string) => cid.replace(/^<|>$/g, '');

export async function parseEml(raw: Uint8Array): Promise<OpenedEml> {
  const parsed = await PostalMime.parse(raw);
  const attachmentBytes = new Map<string, Uint8Array>();
  const attachments: AttachmentView[] = [];
  const inline: AttachmentView[] = [];
  parsed.attachments.forEach((part, index) => {
    const bytes = bytesOf(part.content);
    const blobId = `file:${index}`;
    attachmentBytes.set(blobId, bytes);
    const view: AttachmentView = {
      blobId,
      name: part.filename ?? 'attachment',
      type: part.mimeType,
      size: bytes.length,
      cid: part.contentId ? contentId(part.contentId) : null,
    };
    (part.disposition === 'inline' && view.cid ? inline : attachments).push(view);
  });
  const from = mailboxes(parsed.from ? [parsed.from] : undefined)[0] ?? null;
  const date = parsed.date ? new Date(parsed.date) : null;
  const when = date && !Number.isNaN(date.getTime()) ? date.toISOString() : new Date(0).toISOString();
  return {
    attachmentBytes,
    view: {
      id: 'file',
      blobId: '',
      threadId: 'file',
      subject: parsed.subject ?? null,
      from,
      to: mailboxes(parsed.to),
      cc: mailboxes(parsed.cc),
      replyTo: mailboxes(parsed.replyTo),
      receivedAt: when,
      sentAt: when,
      text: parsed.text ?? '',
      html: parsed.html ?? null,
      attachments,
      inline,
      messageId: parsed.messageId ? [parsed.messageId] : [],
      references: parsed.references ? parsed.references.split(/\s+/).filter(Boolean) : [],
      keywords: { $seen: true },
      mailboxIds: {},
      // A file has no receiving server whose verdict could be read, so there is nothing to warn about.
      senderWarnings: [],
      importance: null,
      receiptRequested: false,
    },
  };
}
