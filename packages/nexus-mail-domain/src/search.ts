// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/search.ts
// Responsibility:   Implements search.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { EmailFilterCondition, Filter } from '@nexus-mail/jmap-client';

/**
 * Search syntax as in Gmail and Outlook: from: to: cc: bcc: subject: has:attachment is:unread
 * label:name in:folder before: after: newer_than:7d larger:5M, -negation, OR. Other words search
 * the whole message; an unknown operator is searched as text, never dropped.
 */

export interface SearchContext {
  /** Resolves `in:` names (role or display name, case-insensitive) to mailbox ids. */
  mailboxId: (name: string) => string | undefined;
  /** Resolves `label:` names (category name or id, case-insensitive) to the keyword that marks them. */
  labelKeyword?: (name: string) => string | undefined;
  now: Date;
}

export interface Token {
  negated: boolean;
  key: string | null;
  value: string;
}

const TOKEN = /(-?)(?:([a-z_]+):)?(?:"([^"]*)"|(\S+))/gi;

export function tokenize(query: string): Token[] {
  const tokens: Token[] = [];
  for (const match of query.matchAll(TOKEN)) {
    const value = match[3] ?? match[4] ?? '';
    const key = match[2]?.toLowerCase() ?? null;
    if (value === '' && key === null) continue;
    tokens.push({ negated: match[1] === '-', key, value });
  }
  return tokens;
}

const UNITS: Record<string, number> = { k: 1024, m: 1024 ** 2, g: 1024 ** 3 };

export function parseSize(value: string): number | null {
  const match = /^(\d+(?:\.\d+)?)([kmg]?)b?$/i.exec(value);
  if (!match?.[1]) return null;
  const unit = UNITS[(match[2] ?? '').toLowerCase()] ?? 1;
  return Math.round(Number(match[1]) * unit);
}

const DAY_MS = 86_400_000;

/** `7d`, `2w`, `3m` (months of 30 days), `1y` before `now`. */
export function relativeDate(value: string, now: Date): Date | null {
  const match = /^(\d+)([dwmy])$/i.exec(value);
  if (!match?.[1] || !match[2]) return null;
  const days = { d: 1, w: 7, m: 30, y: 365 }[match[2].toLowerCase() as 'd' | 'w' | 'm' | 'y'];
  return new Date(now.getTime() - Number(match[1]) * days * DAY_MS);
}

/** `YYYY-MM-DD` or `YYYY/MM/DD` as midnight UTC; anything else is not a date. */
export function absoluteDate(value: string): Date | null {
  const match = /^(\d{4})[-/](\d{2})[-/](\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) || date.getUTCDate() !== Number(match[3]) ? null : date;
}

function condition(token: Token, context: SearchContext): EmailFilterCondition | null {
  const { key, value } = token;
  switch (key) {
    case 'from':
    case 'to':
    case 'cc':
    case 'bcc':
    case 'subject':
    case 'body':
      return { [key]: value };
    case 'has':
      return value.toLowerCase() === 'attachment' ? { hasAttachment: true } : null;
    case 'is': {
      const flag = value.toLowerCase();
      if (flag === 'unread') return { notKeyword: '$seen' };
      if (flag === 'read') return { hasKeyword: '$seen' };
      if (flag === 'flagged' || flag === 'starred') return { hasKeyword: '$flagged' };
      if (flag === 'draft') return { hasKeyword: '$draft' };
      if (flag === 'pinned') return { hasKeyword: '$pinned' };
      if (flag === 'snoozed') return { hasKeyword: '$snoozed' };
      if (flag === 'answered') return { hasKeyword: '$answered' };
      return null;
    }
    case 'label': {
      const keyword = context.labelKeyword?.(value);
      return keyword ? { hasKeyword: keyword } : null;
    }
    case 'in': {
      const id = context.mailboxId(value);
      return id ? { inMailbox: id } : null;
    }
    case 'before':
    case 'after': {
      const date = absoluteDate(value);
      return date ? { [key]: date.toISOString() } : null;
    }
    case 'older_than':
    case 'newer_than': {
      const date = relativeDate(value, context.now);
      if (!date) return null;
      return key === 'older_than' ? { before: date.toISOString() } : { after: date.toISOString() };
    }
    case 'larger':
    case 'smaller': {
      const size = parseSize(value);
      if (size === null) return null;
      return key === 'larger' ? { minSize: size } : { maxSize: size };
    }
    case null:
      return { text: value };
    default:
      return null;
  }
}

/** Builds the JMAP filter; returns null for an empty query (no filtering). */
export function parseSearch(query: string, context: SearchContext): Filter<EmailFilterCondition> | null {
  const groups: Filter<EmailFilterCondition>[][] = [[]];
  for (const token of tokenize(query)) {
    if (token.key === null && !token.negated && token.value === 'OR') {
      groups.push([]);
      continue;
    }
    const parsed = condition(token, context) ?? {
      text: token.key === null ? token.value : `${token.key}:${token.value}`,
    };
    const current = groups[groups.length - 1] ?? [];
    current.push(token.negated ? { operator: 'NOT', conditions: [parsed] } : parsed);
  }
  const alternatives = groups
    .filter((group) => group.length > 0)
    .map((group): Filter<EmailFilterCondition> => {
      const [only, ...rest] = group;
      return only && rest.length === 0 ? only : { operator: 'AND', conditions: group };
    });
  const [first, ...others] = alternatives;
  if (!first) return null;
  return others.length === 0 ? first : { operator: 'OR', conditions: alternatives };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
