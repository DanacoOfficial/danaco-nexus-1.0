// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/compose-seed.ts
// Responsibility:   Implements compose-seed.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  escapeHtml,
  forwardDraft,
  formatAddress,
  messageHtml,
  messageText,
  quotedReplyHtml,
  replyDraft,
  sanitizeOutgoingHtml,
  textToHtml,
} from '@nexus-mail/domain';
import type { DraftAttachment, DraftInlineImage, Email, Importance } from '@nexus-mail/jmap-client';
import type { WindowLike } from 'dompurify';
import type { ComposeFields } from './composer';

export interface ComposeSeed {
  replyTo?: Email;
  all?: boolean;
  own?: string[];
  forward?: Email;
  /** A reply proposed by the assistant; it only fills the form, the person still reviews and sends. */
  draft?: { to: string[]; subject: string; text: string };
  /** A draft opened from the Drafts folder to continue writing. */
  edit?: Email;
  /** Outbox key of a draft reopened from the outbox: queuing again replaces that entry. */
  queueKey?: string;
  /** A message to send along as an attached `.eml` (phishing report). */
  report?: { message: Email; to: string; subject: string };
}

export interface SeedLabels {
  attribution: (sender: string, date: string) => string;
  forwardHeader: (fields: { from: string; to: string; date: string; subject: string }) => string;
}

export interface SeedResult {
  fields: ComposeFields;
  /** Initial editor content, without the signature (added once the sender is known). */
  html: string;
  /** Pictures of an opened draft that the HTML refers to; the editor shows them from `displayUrl`. */
  inline: DraftInlineImage[];
  /** Where the signature goes in `html`: after the text of the writer, above any quoted message. */
  signatureAt: number;
}

const EMPTY: ComposeFields = { identityId: '', to: '', cc: '', bcc: '', subject: '', text: '' };

export function toAttachment(part: Email['attachments'][number]): DraftAttachment | null {
  return part.blobId
    ? { blobId: part.blobId, type: part.type, name: part.name ?? 'attachment', size: part.size }
    : null;
}

const isInline = (part: Email['attachments'][number]) => Boolean(part.cid) && part.type.startsWith('image/');

function importanceOf(email: Email): Importance | undefined {
  const text = (email['header:Importance:asText'] ?? '').trim().toLowerCase();
  if (text === 'high' || text === 'low') return text;
  return undefined;
}

/** Content the composer starts with for a new message, a reply, a forward, an assistant draft or an opened draft. */
export function seedCompose(
  seed: ComposeSeed,
  labels: SeedLabels,
  displayUrl: (part: DraftInlineImage) => string,
  window: WindowLike,
): SeedResult {
  const originalHtml = (email: Email) =>
    sanitizeOutgoingHtml(messageHtml(email) ?? textToHtml(messageText(email)), window);

  if (seed.edit) {
    const draft = seed.edit;
    const parts = [...draft.attachments, ...draft.htmlBody.filter((part) => part.blobId && part.cid)];
    const inline = parts.flatMap((part) => {
      const attachment = toAttachment(part);
      return attachment && isInline(part) && part.cid
        ? [{ ...attachment, cid: part.cid.replace(/^<|>$/g, '') }]
        : [];
    });
    let html = messageHtml(draft) ?? textToHtml(messageText(draft));
    for (const image of inline) html = html.split(`cid:${image.cid}`).join(displayUrl(image));
    const importance = importanceOf(draft);
    return {
      fields: {
        ...EMPTY,
        to: (draft.to ?? []).map(formatAddress).join(', '),
        cc: (draft.cc ?? []).map(formatAddress).join(', '),
        bcc: (draft.bcc ?? []).map(formatAddress).join(', '),
        ...(draft.replyTo?.length ? { replyTo: draft.replyTo.map(formatAddress).join(', ') } : {}),
        subject: draft.subject ?? '',
        text: messageText(draft),
        ...(draft.inReplyTo ? { inReplyTo: draft.inReplyTo } : {}),
        ...(draft.references ? { references: draft.references } : {}),
        attachments: draft.attachments
          .filter((part) => !isInline(part))
          .flatMap((part) => toAttachment(part) ?? []),
        ...(importance ? { importance } : {}),
        ...(draft['header:Disposition-Notification-To:asText'] ? { readReceipt: true } : {}),
      },
      html,
      inline,
      signatureAt: html.length,
    };
  }

  if (seed.replyTo) {
    const original = seed.replyTo;
    const reply = replyDraft(
      original,
      seed.own ?? [],
      seed.all ?? false,
      messageText(original),
      labels.attribution,
    );
    const attribution = labels.attribution(
      original.from?.[0] ? formatAddress(original.from[0]) : '',
      original.sentAt ?? original.receivedAt,
    );
    const lead = seed.draft ? textToHtml(seed.draft.text) : '<p></p>';
    return {
      fields: {
        ...EMPTY,
        to: seed.draft ? seed.draft.to.join(', ') : reply.to.map(formatAddress).join(', '),
        cc: reply.cc.map(formatAddress).join(', '),
        subject: reply.subject,
        text: seed.draft ? `${seed.draft.text}${reply.quotedText}` : reply.quotedText,
        inReplyTo: reply.inReplyTo,
        references: reply.references,
      },
      html: `${lead}${quotedReplyHtml(attribution, originalHtml(original))}`,
      inline: [],
      signatureAt: lead.length,
    };
  }

  if (seed.draft)
    return {
      fields: { ...EMPTY, to: seed.draft.to.join(', '), subject: seed.draft.subject, text: seed.draft.text },
      html: textToHtml(seed.draft.text),
      inline: [],
      signatureAt: textToHtml(seed.draft.text).length,
    };

  if (seed.forward) {
    const original = seed.forward;
    const forward = forwardDraft(original, messageText(original), labels.forwardHeader);
    const header = labels.forwardHeader({
      from: (original.from ?? []).map(formatAddress).join(', '),
      to: (original.to ?? []).map(formatAddress).join(', '),
      date: original.sentAt ?? original.receivedAt,
      subject: original.subject ?? '',
    });
    return {
      fields: {
        ...EMPTY,
        subject: forward.subject,
        text: forward.text,
        attachments: original.attachments
          .filter((part) => !isInline(part))
          .flatMap((part) => toAttachment(part) ?? []),
      },
      html: `<p></p><p>${escapeHtml(header).replace(/\n/g, '<br>')}</p>${originalHtml(original)}`,
      inline: [],
      signatureAt: '<p></p>'.length,
    };
  }

  if (seed.report)
    return {
      fields: {
        ...EMPTY,
        to: seed.report.to,
        subject: seed.report.subject,
        attachments: [
          {
            blobId: seed.report.message.blobId,
            type: 'message/rfc822',
            name: 'report.eml',
            size: seed.report.message.size,
          },
        ],
      },
      html: '<p></p>',
      inline: [],
      signatureAt: '<p></p>'.length,
    };

  return { fields: EMPTY, html: '<p></p>', inline: [], signatureAt: '<p></p>'.length };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
