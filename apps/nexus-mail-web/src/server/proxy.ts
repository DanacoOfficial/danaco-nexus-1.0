// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/proxy.ts
// Responsibility:   Implements proxy.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  crossSiteRejected,
  type MailTokenExchange,
  NoMailboxError,
  type OidcClient,
  SessionExpiredError,
  type SessionStore,
} from '@nexus-mail/bff';

/** Own prefix of the webmail intermediary: the gateway sends bare `/jmap` and `/.well-known/jmap` straight to the mail server (native clients). */
export const BFF_PREFIX = '/bff';

const DOWNLOAD = /^\/jmap\/download\//;

/** Upstream paths the webmail may reach; everything else on the mail server stays private. */
const ALLOWED = [
  /^\/\.well-known\/jmap$/,
  /^\/jmap\/session$/,
  /^\/jmap\/?$/,
  /^\/jmap\/upload\/[^/]+\/?$/,
  /^\/jmap\/download\/[^/]+\/[^/]+\/[^/]+$/,
  /^\/jmap\/eventsource\/?$/,
];

const REQUEST_HEADERS = ['accept', 'content-type', 'content-length', 'last-event-id'];
const RESPONSE_HEADERS = [
  'content-type',
  'content-length',
  'content-disposition',
  'cache-control',
  'etag',
  'location',
];

export interface ProxyContext {
  sessions: SessionStore;
  oidc: OidcClient;
  mailTokens: MailTokenExchange;
  jmapUrl: string;
  publicOrigin: string;
  sessionId: string | undefined;
  fetch?: typeof fetch;
}

function problem(status: number, type: string, title: string): Response {
  return Response.json(
    { type, title, status },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );
}

/**
 * JMAP pass-through of the BFF (ADR-0021): attaches the session's mail-server token (ADR-0031) and
 * streams bodies both ways, so uploads, downloads and push are never buffered.
 */
export async function proxyJmap(request: Request, context: ProxyContext): Promise<Response> {
  const url = new URL(request.url);
  // The webmail asks under its own prefix; the mail server sees the bare path.
  const upstreamPath = url.pathname.startsWith(`${BFF_PREFIX}/`) ? url.pathname.slice(BFF_PREFIX.length) : url.pathname;
  if (url.pathname === upstreamPath || !ALLOWED.some((pattern) => pattern.test(upstreamPath)))
    return problem(404, 'about:blank', 'Not Found');
  if (crossSiteRejected(request, context.publicOrigin))
    return problem(403, 'about:blank', 'Cross-site request refused');
  if (!context.sessionId) return problem(401, 'about:blank', 'Sign-in required');
  let token: string;
  try {
    ({ token } = await context.sessions.mailToken(context.sessionId, context.oidc, context.mailTokens));
  } catch (error) {
    if (error instanceof SessionExpiredError) return problem(401, 'about:blank', 'Sign-in required');
    if (error instanceof NoMailboxError) return problem(409, 'about:blank', 'The account has no mailbox yet');
    throw error;
  }
  const headers = new Headers({ authorization: `Bearer ${token}` });
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const upstream = await (context.fetch ?? fetch)(
    `${context.jmapUrl.replace(/\/+$/, '')}${upstreamPath}${url.search}`,
    {
      method: request.method,
      headers,
      body: hasBody ? request.body : null,
      redirect: 'manual',
      ...(hasBody ? { duplex: 'half' } : {}),
      signal: request.signal,
    },
  );
  // The session is valid and its token fresh: a 401 of the mail server means it refused the token
  // (configuration), not that the user must sign in again — answering 401 would loop the sign-in.
  if (upstream.status === 401)
    return problem(502, 'about:blank', 'The mail server refused the session token');
  const responseHeaders = new Headers({ 'x-content-type-options': 'nosniff' });
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) responseHeaders.set(name, value);
  }
  // Redirects of the mail server (`/.well-known/jmap` → `/jmap/session`, answered under `/bff`) point at its own
  // origin and scheme; the browser must stay on the webmail.
  if (DOWNLOAD.test(upstreamPath)) {
    // Attachments are sender content with a type the client may choose (`accept`): never rendered as
    // a page of the webmail origin, which carries the session.
    const disposition = responseHeaders.get('content-disposition') ?? '';
    const parameters = disposition.includes(';') ? disposition.slice(disposition.indexOf(';')) : '';
    responseHeaders.set('content-disposition', `attachment${parameters}`);
    responseHeaders.set('content-security-policy', "default-src 'none'; sandbox");
  }
  const location = responseHeaders.get('location');
  if (location !== null) {
    const target = new URL(location, context.jmapUrl);
    responseHeaders.set('location', `${context.publicOrigin}${BFF_PREFIX}${target.pathname}${target.search}`);
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
