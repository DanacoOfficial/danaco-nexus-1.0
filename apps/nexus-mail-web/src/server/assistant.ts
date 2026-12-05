// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/assistant.ts
// Responsibility:   Implements assistant.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { crossSiteRejected, type OidcClient, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';

const TASKS = new Set([
  'summarize',
  'reply',
  'event',
  'ask',
  'ask_mailbox',
  'tone',
  'translate',
  'quick_replies',
  'classify',
  'create_task',
  'set_reminder',
  'digest',
  'agenda',
  'find_slot',
  'reschedule',
  'compose_help',
  'improve',
  'shorten',
]);

export interface AssistantProxyContext {
  sessions: SessionStore;
  oidc: OidcClient;
  /** Base URL of the assistant service; null when the deployment has no assistant. */
  assistantUrl: string | null;
  publicOrigin: string;
  sessionId: string | undefined;
  fetch?: typeof fetch;
}

function problem(status: number, title: string): Response {
  return Response.json(
    { type: 'about:blank', title, status },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );
}

/**
 * `POST /api/assistant/{task}` of the BFF (ADR-0024): the browser never holds a token; the session's
 * Nexus Home token is attached here and the event stream is passed through unbuffered.
 */
export async function proxyAssistant(
  request: Request,
  task: string,
  context: AssistantProxyContext,
): Promise<Response> {
  if (!context.assistantUrl) return problem(404, 'The assistant is not available');
  if (request.method !== 'POST' || !TASKS.has(task)) return problem(404, 'Not Found');
  if (crossSiteRejected(request, context.publicOrigin)) return problem(403, 'Cross-site request refused');
  if (!context.sessionId) return problem(401, 'Sign-in required');
  let token: string;
  try {
    token = await context.sessions.accessToken(context.sessionId, context.oidc);
  } catch (error) {
    if (error instanceof SessionExpiredError) return problem(401, 'Sign-in required');
    throw error;
  }
  const upstream = await (context.fetch ?? fetch)(
    `${context.assistantUrl.replace(/\/+$/, '')}/v1/assistant/${task}`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: await request.text(),
      signal: request.signal,
    },
  );
  // A fresh session token refused by the assistant is a configuration problem, not a sign-in one.
  if (upstream.status === 401) return problem(502, 'The assistant refused the session token');
  const headers = new Headers({ 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' });
  for (const name of ['content-type', 'retry-after']) {
    const value = upstream.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
