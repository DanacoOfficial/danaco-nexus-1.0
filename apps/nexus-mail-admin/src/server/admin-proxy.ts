// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/server/admin-proxy.ts
// Responsibility:   Implements admin-proxy.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { crossSiteRejected, type OidcClient, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';

const ORGANIZATION = '[0-9a-f-]{36}';
const DOMAIN = '[a-z0-9][a-z0-9.-]{2,252}';

/** Paths of `admin-api` the portal may reach; everything else stays private. */
const ALLOWED: { method: string; pattern: RegExp }[] = [
  { method: 'GET', pattern: /^me$/ },
  { method: 'GET', pattern: /^organizations$/ },
  { method: 'POST', pattern: /^organizations$/ },
  {
    method: 'GET',
    pattern:
      /^organizations\/[0-9a-f-]{36}\/(admins|audit|domains|users|trace|retention|overview|quarantine|shared-mailboxes)$/,
  },
  { method: 'POST', pattern: /^organizations\/[0-9a-f-]{36}\/shared-mailboxes$/ },
  { method: 'DELETE', pattern: /^organizations\/[0-9a-f-]{36}\/shared-mailboxes\/[A-Za-z0-9_-]{1,64}$/ },
  {
    method: 'PUT',
    pattern: /^organizations\/[0-9a-f-]{36}\/shared-mailboxes\/[A-Za-z0-9_-]{1,64}\/members$/,
  },
  {
    method: 'DELETE',
    pattern:
      /^organizations\/[0-9a-f-]{36}\/shared-mailboxes\/[A-Za-z0-9_-]{1,64}\/members\/[A-Za-z0-9_-]{1,64}$/,
  },
  {
    method: 'POST',
    pattern:
      /^organizations\/[0-9a-f-]{36}\/quarantine\/[A-Za-z0-9_-]{1,200}\/[A-Za-z0-9_-]{1,200}\/release$/,
  },
  {
    method: 'DELETE',
    pattern: /^organizations\/[0-9a-f-]{36}\/quarantine\/[A-Za-z0-9_-]{1,200}\/[A-Za-z0-9_-]{1,200}$/,
  },
  { method: 'POST', pattern: /^organizations\/[0-9a-f-]{36}\/domains$/ },
  { method: 'PUT', pattern: /^organizations\/[0-9a-f-]{36}\/retention$/ },
  // `.` and `..` would be normalized away into a path outside this list.
  { method: 'PUT', pattern: /^organizations\/[0-9a-f-]{36}\/admins\/(?!\.\.?$)[^/]{1,200}$/ },
  { method: 'DELETE', pattern: /^organizations\/[0-9a-f-]{36}\/admins\/(?!\.\.?$)[^/]{1,200}$/ },
  { method: 'GET', pattern: /^organizations\/[0-9a-f-]{36}\/users\/[0-9a-f-]{36}\/mailboxes$/ },
  { method: 'GET', pattern: /^organizations\/[0-9a-f-]{36}\/domains\/[a-z0-9.-]{3,253}\/lists$/ },
  { method: 'POST', pattern: /^organizations\/[0-9a-f-]{36}\/domains\/[a-z0-9.-]{3,253}\/lists$/ },
  {
    method: 'PUT',
    pattern:
      /^organizations\/[0-9a-f-]{36}\/domains\/[a-z0-9.-]{3,253}\/lists\/[A-Za-z0-9_-]{1,64}\/recipients$/,
  },
  {
    method: 'DELETE',
    pattern: /^organizations\/[0-9a-f-]{36}\/domains\/[a-z0-9.-]{3,253}\/lists\/[A-Za-z0-9_-]{1,64}$/,
  },
  { method: 'PUT', pattern: /^mailboxes\/[A-Za-z0-9_-]{1,64}\/(suspended|aliases|legal-hold)$/ },
  { method: 'DELETE', pattern: /^mailboxes\/[A-Za-z0-9_-]{1,64}$/ },
  { method: 'GET', pattern: new RegExp(`^organizations/${ORGANIZATION}/domains/${DOMAIN}/dns$`) },
  { method: 'POST', pattern: new RegExp(`^organizations/${ORGANIZATION}/domains/${DOMAIN}/verify$`) },
  { method: 'POST', pattern: new RegExp(`^organizations/${ORGANIZATION}/domains/${DOMAIN}/dkim/rotate$`) },
  { method: 'DELETE', pattern: new RegExp(`^organizations/${ORGANIZATION}/domains/${DOMAIN}$`) },
  {
    method: 'GET',
    pattern: new RegExp(`^organizations/${ORGANIZATION}/domains/${DOMAIN}/reports/(dmarc|tls)$`),
  },
  { method: 'GET', pattern: /^platform\/(monitoring|audit|security-events|queue|admins)$/ },
  { method: 'DELETE', pattern: /^platform\/queue\/[A-Za-z0-9_-]{1,64}$/ },
  { method: 'PUT', pattern: /^platform\/admins\/(?!\.\.?$)[^/]{1,200}$/ },
  { method: 'DELETE', pattern: /^platform\/admins\/(?!\.\.?$)[^/]{1,200}$/ },
];

export interface AdminProxyContext {
  sessions: SessionStore;
  oidc: OidcClient;
  adminApiUrl: string;
  publicOrigin: string;
  sessionId: string | undefined;
  fetch?: typeof fetch;
}

function problem(status: number, title: string): Response {
  return Response.json(
    { type: 'about:blank', title, status },
    { status, headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' } },
  );
}

/**
 * `/api/admin/{path}` of the portal BFF: attaches the session's Nexus Home token and passes the
 * answer of `admin-api` through, problems included. Roles are decided there, never here (ADR-0025).
 */
export async function proxyAdmin(
  request: Request,
  path: string,
  context: AdminProxyContext,
): Promise<Response> {
  if (!ALLOWED.some((entry) => entry.method === request.method && entry.pattern.test(path)))
    return problem(404, 'Not Found');
  if (crossSiteRejected(request, context.publicOrigin)) return problem(403, 'Cross-site request refused');
  if (!context.sessionId) return problem(401, 'Sign-in required');
  let token: string;
  try {
    token = await context.sessions.accessToken(context.sessionId, context.oidc);
  } catch (error) {
    if (error instanceof SessionExpiredError) return problem(401, 'Sign-in required');
    throw error;
  }
  const query = new URL(request.url).search;
  const hasBody = request.method === 'POST' || request.method === 'PUT';
  const upstream = await (context.fetch ?? fetch)(
    `${context.adminApiUrl.replace(/\/+$/, '')}/v1/${path}${query}`,
    {
      method: request.method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(hasBody ? { 'content-type': 'application/json' } : {}),
      },
      ...(hasBody ? { body: await request.text() } : {}),
    },
  );
  if (upstream.status === 401) return problem(502, 'The admin API refused the session token');
  const headers = new Headers({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  const type = upstream.headers.get('content-type');
  if (type) headers.set('content-type', type);
  return new Response(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
