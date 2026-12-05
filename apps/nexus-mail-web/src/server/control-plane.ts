// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/control-plane.ts
// Responsibility:   Implements control-plane.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { crossSiteRejected, type OidcClient, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';

export interface ControlPlaneContext {
  sessions: SessionStore;
  oidc: OidcClient;
  controlPlaneUrl: string;
  publicOrigin: string;
  sessionId: string | undefined;
  fetch?: typeof fetch;
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ACCOUNT = `external-accounts/${UUID}`;

/** Routes of the control plane (`/v1/me/…`) the webmail may reach for the signed-in person. */
const ALLOWED: { method: string; pattern: RegExp }[] = [
  { method: 'GET', pattern: /^external-accounts$/ },
  { method: 'POST', pattern: /^external-accounts$/ },
  { method: 'GET', pattern: /^external-accounts\/(capabilities|discovery|unified)$/ },
  { method: 'POST', pattern: /^external-accounts\/(oauth\/start|oauth\/cancel|unified\/actions)$/ },
  { method: 'GET', pattern: new RegExp(`^${ACCOUNT}/(folders|messages)$`) },
  { method: 'GET', pattern: new RegExp(`^${ACCOUNT}/messages/[^/]{1,1000}$`) },
  { method: 'POST', pattern: new RegExp(`^${ACCOUNT}/(actions|send)$`) },
  { method: 'PUT', pattern: new RegExp(`^${ACCOUNT}/(password|name)$`) },
  { method: 'DELETE', pattern: new RegExp(`^${ACCOUNT}$`) },
  // Key directory of the person (WKD, ADR-0078): the key of one of their own addresses, publishing and withdrawing.
  { method: 'GET', pattern: /^openpgp-keys\/[^/]{3,254}$/ },
  { method: 'PUT', pattern: /^openpgp-keys\/[^/]{3,254}$/ },
  { method: 'DELETE', pattern: /^openpgp-keys\/[^/]{3,254}$/ },
];

function problem(status: number, title: string, type = 'about:blank'): Response {
  return Response.json(
    { type, title, status },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );
}

async function homeToken(context: ControlPlaneContext): Promise<string | Response> {
  if (!context.sessionId) return problem(401, 'Sign-in required');
  try {
    return await context.sessions.accessToken(context.sessionId, context.oidc);
  } catch (error) {
    if (error instanceof SessionExpiredError) return problem(401, 'Sign-in required');
    throw error;
  }
}

/**
 * `/api/control/{path}`: the control plane's person-level routes with the session's Home token; the browser
 * never holds a token. Only the listed routes pass, and state changes need the same-origin header.
 */
export async function proxyControlPlane(
  request: Request,
  path: string,
  context: ControlPlaneContext,
): Promise<Response> {
  if (!ALLOWED.some((entry) => entry.method === request.method && entry.pattern.test(path))) {
    return problem(404, 'Not Found');
  }
  if (crossSiteRejected(request, context.publicOrigin)) return problem(403, 'Cross-site request refused');
  const token = await homeToken(context);
  if (token instanceof Response) return token;
  const search = new URL(request.url).search;
  const hasBody = request.method !== 'GET' && request.method !== 'DELETE';
  let upstream: Response;
  try {
    upstream = await (context.fetch ?? fetch)(
      `${context.controlPlaneUrl.replace(/\/+$/, '')}/v1/me/${path}${search}`,
      {
        method: request.method,
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/json',
          ...(hasBody ? { 'content-type': 'application/json' } : {}),
        },
        ...(hasBody ? { body: await request.text() } : {}),
        signal: request.signal,
        redirect: 'error',
      },
    );
  } catch {
    return problem(502, 'The mail service did not answer');
  }
  // The control plane refusing a fresh session token is a configuration problem, not a sign-in one.
  if (upstream.status === 401) return problem(502, 'The mail service refused the session token');
  const headers = new Headers({ 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' });
  const type = upstream.headers.get('content-type');
  if (type) headers.set('content-type', type);
  return new Response(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers });
}

/**
 * `/auth/external/callback`: where the provider sends the person back after consent. The code is handed to the
 * control plane with the session's token; the browser only sees the redirect to the mailbox.
 */
export async function externalAccountCallback(
  request: Request,
  context: ControlPlaneContext,
): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const home = context.publicOrigin;
  const back = (result: string) =>
    new Response(null, {
      status: 302,
      headers: { location: `${home}/?external=${result}`, 'cache-control': 'no-store' },
    });
  const state = query.get('state');
  const code = query.get('code');
  const token = await homeToken(context);
  if (token instanceof Response) {
    return new Response(null, {
      status: 302,
      headers: { location: `${home}/auth/login`, 'cache-control': 'no-store' },
    });
  }
  if (!state) return back('failed');
  const call = (path: string, body: unknown) =>
    (context.fetch ?? fetch)(
      `${context.controlPlaneUrl.replace(/\/+$/, '')}/v1/me/external-accounts/${path}`,
      {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
      },
    );
  try {
    if (query.get('error') || !code) {
      await call('oauth/cancel', { state });
      return back('cancelled');
    }
    const response = await call('oauth/complete', { state, code });
    return back(response.ok ? 'added' : 'failed');
  } catch {
    return back('failed');
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
