// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/compose.ts
// Responsibility:   Implements compose.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, EmailAddress } from '@nexus-mail/jmap-client';

const ADDRESS = /^[^\s@<>(),;:"]+@[^\s@<>(),;:".]+(?:\.[^\s@<>(),;:".]+)+$/;

export interface ParsedAddresses {
  valid: EmailAddress[];
  invalid: string[];
}

/** Splits at commas and semicolons that are not inside quotes or angle brackets. */
function splitList(input: string): string[] {
  const parts: string[] = [];
  let current = '';
  let quoted = false;
  let angled = false;
  for (const character of input) {
    if (character === '"') quoted = !quoted;
    else if (character === '<' && !quoted) angled = true;
    else if (character === '>' && !quoted) angled = false;
    if ((character === ',' || character === ';') && !quoted && !angled) {
      parts.push(current);
      current = '';
    } else current += character;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** Parses what people type into To/Cc/Bcc: `Anna Nowak <anna@x.pl>, "Kowalski, Jan" <jan@x.pl>; ola@x.pl`. */
export function parseAddressList(input: string): ParsedAddresses {
  const valid: EmailAddress[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const part of splitList(input)) {
    // `Name <address>`: the last `<` opens the address (a regex here backtracks on many `<`).
    const open = part.endsWith('>') ? part.lastIndexOf('<') : -1;
    const angled = open >= 0 && open < part.length - 2;
    const email = (angled ? part.slice(open + 1, -1) : part).trim();
    const name =
      (angled ? part.slice(0, open) : '')
        .trim()
        .replace(/^"(.*)"$/, '$1')
        .trim() || null;
    if (!ADDRESS.test(email)) {
      invalid.push(part);
      continue;
    }
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push({ name, email });
  }
  return { valid, invalid };
}

export function formatAddress(address: EmailAddress): string {
  if (!address.name) return address.email;
  return /[",;<>@]/.test(address.name)
    ? `"${address.name.replace(/"/g, '')}" <${address.email}>`
    : `${address.name} <${address.email}>`;
}

/** Strips any stack of reply/forward prefixes in the languages our users write in, then adds one. */
export function prefixedSubject(subject: string | null, prefix: 'Re' | 'Fwd'): string {
  const base = (subject ?? '')
    .replace(/^\s*(?:(?:re|odp|aw|fwd?|pd|przekaż|wg|tr)\s*(?:\[\d+\]\s*)?:\s*)+/i, '')
    .trim();
  return `${prefix}: ${base}`;
}

export interface ReplyDraft {
  to: EmailAddress[];
  cc: EmailAddress[];
  subject: string;
  inReplyTo: string[];
  references: string[];
  quotedText: string;
}

function quote(text: string): string {
  return text
    .split('\n')
    .map((line) => (line.startsWith('>') ? `>${line}` : `> ${line}`))
    .join('\n');
}

/**
 * Reply or reply-all to a message: recipients follow RFC 5322 (Reply-To over From), the user's own
 * addresses are removed, and threading headers keep the conversation together.
 */
export function replyDraft(
  original: Pick<
    Email,
    'from' | 'replyTo' | 'to' | 'cc' | 'subject' | 'messageId' | 'references' | 'sentAt' | 'receivedAt'
  >,
  own: readonly string[],
  all: boolean,
  bodyText: string,
  attribution: (sender: string, date: string) => string,
): ReplyDraft {
  const mine = new Set(own.map((address) => address.toLowerCase()));
  const primary = original.replyTo?.length ? original.replyTo : (original.from ?? []);
  const unique = (list: readonly EmailAddress[], exclude: ReadonlySet<string>) => {
    const result: EmailAddress[] = [];
    const seen = new Set(exclude);
    for (const address of list) {
      const key = address.email.toLowerCase();
      if (seen.has(key) || mine.has(key)) continue;
      seen.add(key);
      result.push(address);
    }
    return result;
  };
  let to = unique(primary, new Set());
  // Replying to one's own sent message goes to its original recipients.
  if (to.length === 0) to = unique(original.to ?? [], new Set());
  const cc = all
    ? unique(
        [...(original.to ?? []), ...(original.cc ?? [])],
        new Set(to.map((address) => address.email.toLowerCase())),
      )
    : [];
  const messageIds = original.messageId ?? [];
  const sender = original.from?.[0];
  return {
    to,
    cc,
    subject: prefixedSubject(original.subject, 'Re'),
    inReplyTo: messageIds,
    references: [...(original.references ?? []), ...messageIds],
    quotedText: `\n\n${attribution(sender ? formatAddress(sender) : '', original.sentAt ?? original.receivedAt)}\n${quote(bodyText)}`,
  };
}

export function forwardDraft(
  original: Pick<Email, 'from' | 'to' | 'subject' | 'sentAt' | 'receivedAt'>,
  bodyText: string,
  header: (fields: { from: string; to: string; date: string; subject: string }) => string,
): { subject: string; text: string } {
  return {
    subject: prefixedSubject(original.subject, 'Fwd'),
    text: `\n\n${header({
      from: (original.from ?? []).map(formatAddress).join(', '),
      to: (original.to ?? []).map(formatAddress).join(', '),
      date: original.sentAt ?? original.receivedAt,
      subject: original.subject ?? '',
    })}\n\n${bodyText}`,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
