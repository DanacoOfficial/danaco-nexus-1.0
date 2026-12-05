// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/mime.ts
// Responsibility:   Implements mime.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import MailComposer from 'nodemailer/lib/mail-composer/index.js';
import type { Address, OutgoingMessage } from './types.js';

function formatted(address: Address): { name: string; address: string } {
  return { name: address.name ?? '', address: address.email };
}

/** The message as RFC 5322 bytes, for APIs and servers that take a raw message (Gmail, SMTP, IMAP APPEND). */
export function composeRaw(message: OutgoingMessage): Promise<Buffer> {
  const composer = new MailComposer({
    from: formatted(message.from),
    to: message.to.map(formatted),
    cc: message.cc.map(formatted),
    bcc: message.bcc.map(formatted),
    subject: message.subject,
    text: message.text,
    ...(message.html ? { html: message.html } : {}),
    ...(message.inReplyTo ? { inReplyTo: message.inReplyTo } : {}),
    ...(message.references?.length ? { references: message.references } : {}),
  });
  return new Promise((resolve, reject) => {
    composer.compile().build((error, built) => {
      if (error) reject(error);
      else resolve(built);
    });
  });
}

/** Snippet shown in lists: the first words of the text, whitespace collapsed. */
export function snippetOf(text: string, length = 140): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, length);
}

/** Plain text of an HTML body for snippets and for models; markup, scripts and styles are dropped. */
export function htmlToText(html: string): string {
  return (
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      // A paragraph and a heading end with an empty line; a line break, a block, a row and an item with a line.
      .replace(/<\/(p|h[1-6])>/gi, '\n\n')
      .replace(/<br\s*\/?>|<\/(div|tr|li)>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/[ \t]+/g, ' ')
      // No space left at the start or the end of a line by the tags removed around it.
      .replace(/ *\n */g, '\n')
      .replace(/\n\s*\n+/g, '\n\n')
      .trim()
  );
}

/** Recipients of a header value `Name <a@b>, c@d` as addresses. */
export function parseAddressList(value: string): Address[] {
  const result: Address[] = [];
  for (const part of value.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)) {
    const match =
      /^\s*(?:"?([^"<]*?)"?\s*)?<([^<>@\s]+@[^<>\s]+)>\s*$/.exec(part) ??
      /^\s*()([^<>@\s,]+@[^<>\s,]+)\s*$/.exec(part);
    if (!match?.[2]) continue;
    const name = match[1]?.trim();
    result.push(name ? { name, email: match[2] } : { email: match[2] });
  }
  return result;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
