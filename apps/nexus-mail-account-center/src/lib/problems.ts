// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/lib/problems.ts
// Responsibility:   Implements problems.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { formatDuration } from '@nexus-mail/i18n';
import { count, format, languageOf, type MessageKey } from '../i18n/messages';

type Texts = Record<MessageKey, string>;

const PROBLEMS: Record<string, MessageKey> = {
  'sign-in-required': 'problemSignIn',
  'invalid-request': 'problemInvalidRequest',
  'cross-site': 'problemCrossSite',
  'alias-limit': 'problemAliasLimit',
  'list-limit': 'problemListLimit',
  'invalid-recipient': 'problemInvalidRecipient',
  'domain-exists': 'problemDomainExists',
  'domain-limit': 'problemDomainLimit',
  'invalid-domain': 'problemInvalidDomain',
  'domain-in-use': 'problemDomainInUse',
  'domain-not-verified': 'problemDomainNotVerified',
  'domain-not-self-service': 'problemDomainNotSelfService',
  'legal-hold': 'problemLegalHold',
  'mail-server-unavailable': 'problemMailServer',
};

interface Problem {
  type?: unknown;
  title?: unknown;
  limit?: unknown;
  retryAfterSeconds?: unknown;
}

/** Waiting time offered when a refusal says "later" without saying when. */
export const DEFAULT_WAIT_SECONDS = 60;

/** Seconds to wait, from the `Retry-After` header (seconds) or the problem's own field; the default otherwise. */
function waitSeconds(response: Response, body: Problem): number {
  const header = Number(response.headers.get('retry-after'));
  if (Number.isFinite(header) && header > 0) return Math.ceil(header);
  const field = typeof body.retryAfterSeconds === 'number' ? body.retryAfterSeconds : 0;
  return field > 0 ? Math.ceil(field) : DEFAULT_WAIT_SECONDS;
}

/** The sentence for a refusal and, for a "too many attempts" refusal, how long to wait before trying again. */
export async function readProblem(
  response: Response,
  t: Texts,
): Promise<{ message: string; retryAfterSeconds: number | null }> {
  const body = (await response.json().catch(() => ({}))) as Problem;
  const code = typeof body.type === 'string' ? body.type.slice(body.type.lastIndexOf('/') + 1) : '';
  if (code === 'too-many-attempts') {
    const seconds = waitSeconds(response, body);
    return {
      message: format(t, 'problemTooManyAttempts', { wait: formatDuration(languageOf(t), seconds) }),
      retryAfterSeconds: seconds,
    };
  }
  const message = ((): string => {
    if (code === 'member-limit' && typeof body.limit === 'number')
      return count(t, 'problemMemberLimit', body.limit);
    const key = PROBLEMS[code];
    if (!key) return t.genericError;
    return format(t, key, {
      limit: typeof body.limit === 'number' ? body.limit : '',
      detail: typeof body.title === 'string' ? body.title : '',
    });
  })();
  return { message, retryAfterSeconds: null };
}

/** A refusal of the BFF written for a person: the problem type decides the sentence, never the server's text. */
export async function problemMessage(response: Response, t: Texts): Promise<string> {
  return (await readProblem(response, t)).message;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
