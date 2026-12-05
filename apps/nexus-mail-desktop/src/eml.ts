// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/eml.ts
// Responsibility:   Implements eml.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { AttachmentView, MessageView } from '@nexus-mail/client-core';
import { messageProtection } from '@nexus-mail/domain';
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

/** Protection of a message read from a file, judged by the kinds of its parts and by armor in the text, as for a message from the server. */
function fileProtection(text: string, partTypes: readonly string[]): Pick<MessageView, 'encryption' | 'signature'> {
  const part = (type: string) => ({
    partId: null,
    blobId: null,
    size: 0,
    name: null,
    type,
    charset: null,
    disposition: null,
    cid: null,
  });
  const { encryption, signature } = messageProtection({
    textBody: [{ ...part('text/plain'), partId: 't' }],
    htmlBody: [],
    attachments: partTypes.map(part),
    bodyValues: { t: { value: text, isEncodingProblem: false, isTruncated: false } },
    preview: '',
  });
  return { encryption, signature };
}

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
      size: 0,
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
      ...fileProtection(parsed.text ?? '', parsed.attachments.map((part) => part.mimeType)),
      autocrypt: parsed.headers.find((header) => header.key === 'autocrypt')?.value ?? null,
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
