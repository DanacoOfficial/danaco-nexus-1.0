// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/support/jmap.ts
// Responsibility:   Implements jmap.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Stack, TestMailbox } from './stack.js';

export const MAIL = 'urn:ietf:params:jmap:mail';
export const SUBMISSION = 'urn:ietf:params:jmap:submission';
export const SIEVE = 'urn:ietf:params:jmap:sieve';
const CORE = 'urn:ietf:params:jmap:core';

type MethodCall = [string, Record<string, unknown>, string];
type MethodResponse = [string, Record<string, unknown>, string];

export interface JmapSession {
  accountId: string;
  apiPath: string;
  uploadPath: string;
  authorization: string;
  /** Accounts the user may access, including shared ones, by account id. */
  accounts: Record<string, { name: string; isPersonal: boolean }>;
}

const basic = (mailbox: TestMailbox) =>
  `Basic ${Buffer.from(`${mailbox.address}:${mailbox.password}`).toString('base64')}`;

/** Opens a JMAP session as a mailbox user (Basic authentication on the stack's HTTP listener). */
export async function openSession(stack: Stack, mailbox: TestMailbox): Promise<JmapSession> {
  const authorization = basic(mailbox);
  const response = await fetch(`${stack.httpUrl}/jmap/session`, { headers: { authorization } });
  if (!response.ok) throw new Error(`JMAP session of ${mailbox.address}: HTTP ${response.status}`);
  const session = (await response.json()) as {
    apiUrl: string;
    uploadUrl: string;
    primaryAccounts: Record<string, string>;
    accounts: Record<string, { name: string; isPersonal: boolean }>;
  };
  return {
    accountId: session.primaryAccounts[MAIL] ?? '',
    apiPath: new URL(session.apiUrl).pathname,
    uploadPath: new URL(session.uploadUrl.replace('{accountId}', '__ACCOUNT__')).pathname,
    authorization,
    accounts: session.accounts,
  };
}

/** One JMAP request; any method-level `error` fails the call so a test never reads a half answer. */
export async function call(
  stack: Stack,
  session: JmapSession,
  using: string[],
  calls: MethodCall[],
): Promise<MethodResponse[]> {
  const response = await fetch(`${stack.httpUrl}${session.apiPath}`, {
    method: 'POST',
    headers: { authorization: session.authorization, 'content-type': 'application/json' },
    body: JSON.stringify({ using: [CORE, ...using], methodCalls: calls }),
  });
  if (!response.ok) throw new Error(`JMAP request: HTTP ${response.status}`);
  const body = (await response.json()) as { methodResponses: MethodResponse[] };
  for (const [name, args] of body.methodResponses) {
    if (name === 'error')
      throw new Error(`JMAP error ${String(args['type'])}: ${String(args['description'])}`);
  }
  return body.methodResponses;
}

/** Uploads a blob into an account and returns its id. */
export async function upload(
  stack: Stack,
  session: JmapSession,
  accountId: string,
  content: string,
  type = 'application/octet-stream',
): Promise<string> {
  const path = session.uploadPath.replace('__ACCOUNT__', encodeURIComponent(accountId));
  const response = await fetch(`${stack.httpUrl}${path}`, {
    method: 'POST',
    headers: { authorization: session.authorization, 'content-type': type },
    body: content,
  });
  if (!response.ok) throw new Error(`JMAP upload: HTTP ${response.status}`);
  return ((await response.json()) as { blobId: string }).blobId;
}

/** Message-IDs of the messages in a mailbox of the account, found by role. */
export async function messageIdsInRole(
  stack: Stack,
  session: JmapSession,
  accountId: string,
  role: string,
): Promise<string[]> {
  const [folders] = await call(
    stack,
    session,
    [MAIL],
    [['Mailbox/query', { accountId, filter: { role } }, 'f']],
  );
  const folder = (folders?.[1]['ids'] as string[] | undefined)?.[0];
  if (!folder) return [];
  const responses = await call(
    stack,
    session,
    [MAIL],
    [
      ['Email/query', { accountId, filter: { inMailbox: folder }, limit: 500 }, 'q'],
      [
        'Email/get',
        {
          accountId,
          '#ids': { resultOf: 'q', name: 'Email/query', path: '/ids' },
          properties: ['messageId'],
        },
        'g',
      ],
    ],
  );
  const list = (responses[1]?.[1]['list'] as { messageId: string[] | null }[] | undefined) ?? [];
  return list.flatMap((email) => email.messageId ?? []).sort();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
