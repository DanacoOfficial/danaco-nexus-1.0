// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/local-filter.ts
// Responsibility:   Implements local-filter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, EmailFilterCondition, Filter } from '@nexus-mail/jmap-client';

/** The fields of a stored list entry the local filter reads. */
type Entry = Pick<
  Email,
  | 'mailboxIds'
  | 'keywords'
  | 'from'
  | 'to'
  | 'cc'
  | 'bcc'
  | 'subject'
  | 'preview'
  | 'receivedAt'
  | 'size'
  | 'hasAttachment'
>;

const addressText = (list: Email['from']) =>
  (list ?? [])
    .map((entry) => `${entry.name ?? ''} ${entry.email}`)
    .join(' ')
    .toLowerCase();

function condition(entry: Entry, filter: EmailFilterCondition): boolean {
  const contains = (haystack: string, needle: string | undefined) =>
    needle === undefined || haystack.includes(needle.toLowerCase());
  if (filter.inMailbox !== undefined && !(filter.inMailbox in entry.mailboxIds)) return false;
  if (filter.inMailboxOtherThan?.some((id) => id in entry.mailboxIds) === true) return false;
  if (filter.hasKeyword !== undefined && entry.keywords[filter.hasKeyword] !== true) return false;
  if (filter.notKeyword !== undefined && entry.keywords[filter.notKeyword] === true) return false;
  if (filter.hasAttachment !== undefined && entry.hasAttachment !== filter.hasAttachment) return false;
  if (filter.before !== undefined && !(entry.receivedAt < filter.before)) return false;
  if (filter.after !== undefined && !(entry.receivedAt >= filter.after)) return false;
  if (filter.minSize !== undefined && entry.size < filter.minSize) return false;
  if (filter.maxSize !== undefined && entry.size > filter.maxSize) return false;
  if (!contains(addressText(entry.from), filter.from)) return false;
  if (!contains(addressText(entry.to), filter.to)) return false;
  if (!contains(addressText(entry.cc), filter.cc)) return false;
  if (!contains(addressText(entry.bcc), filter.bcc)) return false;
  if (!contains((entry.subject ?? '').toLowerCase(), filter.subject)) return false;
  // Message bodies are not part of the replica, so `body` and free text match the stored fields only.
  const text =
    `${entry.subject ?? ''} ${entry.preview} ${addressText(entry.from)} ${addressText(entry.to)}`.toLowerCase();
  if (!contains(text, filter.text) || !contains(text, filter.body)) return false;
  return true;
}

/** Evaluates a JMAP email filter against a stored entry: what a search can still find without the server. */
export function matchesFilter(entry: Entry, filter: Filter<EmailFilterCondition> | null): boolean {
  if (filter === null) return true;
  if ('operator' in filter) {
    const results = filter.conditions.map((inner) => matchesFilter(entry, inner));
    if (filter.operator === 'AND') return results.every(Boolean);
    if (filter.operator === 'OR') return results.some(Boolean);
    return !results.some(Boolean);
  }
  return condition(entry, filter);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
