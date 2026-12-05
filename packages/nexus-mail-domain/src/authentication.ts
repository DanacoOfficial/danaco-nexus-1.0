// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/authentication.ts
// Responsibility:   Implements authentication.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { EmailAddress } from '@nexus-mail/jmap-client';

export type AuthResult =
  'pass' | 'fail' | 'softfail' | 'neutral' | 'none' | 'temperror' | 'permerror' | 'policy';

export interface AuthenticationSummary {
  spf: AuthResult | null;
  dkim: AuthResult | null;
  dmarc: AuthResult | null;
}

const RESULTS: readonly AuthResult[] = [
  'pass',
  'fail',
  'softfail',
  'neutral',
  'none',
  'temperror',
  'permerror',
  'policy',
];
const METHOD = /^\s*(spf|dkim|dmarc)\s*=\s*([a-z]+)/i;

function stripComments(value: string): string {
  let depth = 0;
  let result = '';
  for (const character of value) {
    if (character === '(') depth += 1;
    else if (character === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) result += character;
  }
  return result;
}

/**
 * Results of the receiving server (RFC 8601). Only the topmost header counts: it is the one our own
 * server added; headers below it may have been written by the sender. A message with several DKIM
 * signatures counts as passing when one verified.
 */
export function parseAuthenticationResults(
  headers: readonly string[] | null | undefined,
): AuthenticationSummary {
  const summary: AuthenticationSummary = { spf: null, dkim: null, dmarc: null };
  const top = headers?.[0];
  if (!top) return summary;
  for (const clause of stripComments(top).split(';').slice(1)) {
    const match = METHOD.exec(clause);
    const method = match?.[1]?.toLowerCase() as keyof AuthenticationSummary | undefined;
    const result = match?.[2]?.toLowerCase() as AuthResult | undefined;
    if (!method || !result || !RESULTS.includes(result)) continue;
    if (method === 'dkim' && summary.dkim === 'pass') continue;
    summary[method] = result;
  }
  return summary;
}

export type SenderWarning = 'dmarc-fail' | 'unauthenticated' | 'display-name-address' | 'reply-to-mismatch';

const ADDRESS_IN_TEXT = /[^\s@<>()"',;]+@[^\s@<>()"',;]+\.[^\s@<>()"',;]+/;

function domainOf(address: string): string {
  return address.slice(address.lastIndexOf('@') + 1).toLowerCase();
}

/** Registrable-looking tail of a host (last two labels), enough to treat `mail.x.pl` and `x.pl` as the same. */
function organisation(domain: string): string {
  return domain.split('.').slice(-2).join('.');
}

export interface SenderCheck {
  from: readonly EmailAddress[] | null;
  replyTo: readonly EmailAddress[] | null;
  authentication: AuthenticationSummary;
}

/**
 * Reasons to distrust the sender, strongest first. A message the server could not judge at all
 * (no results, as with mail between mailboxes of this server) raises no authentication warning.
 */
export function senderWarnings(check: SenderCheck): SenderWarning[] {
  const warnings: SenderWarning[] = [];
  const { spf, dkim, dmarc } = check.authentication;
  if (dmarc === 'fail') warnings.push('dmarc-fail');
  else if (dmarc !== 'pass' && (spf === 'fail' || spf === 'softfail') && dkim !== 'pass')
    warnings.push('unauthenticated');
  const sender = check.from?.[0];
  if (sender?.name) {
    const shown = ADDRESS_IN_TEXT.exec(sender.name)?.[0];
    if (shown && organisation(domainOf(shown)) !== organisation(domainOf(sender.email)))
      warnings.push('display-name-address');
  }
  const reply = check.replyTo?.[0];
  if (sender && reply && organisation(domainOf(reply.email)) !== organisation(domainOf(sender.email)))
    warnings.push('reply-to-mismatch');
  return warnings;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
