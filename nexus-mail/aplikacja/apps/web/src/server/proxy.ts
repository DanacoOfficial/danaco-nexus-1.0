import type { OidcClient } from '@nexus-mail/bff';
import { SessionExpiredError, type SessionStore } from '@nexus-mail/bff';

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
 * Cross-site request protection for state-changing calls: the custom header cannot be sent by a
 * form of another site, and `Origin` must be the webmail itself.
 */
export function crossSiteRejected(request: Request, publicOrigin: string): boolean {
  if (request.method === 'GET' || request.method === 'HEAD') return false;
  return (
    request.headers.get('x-requested-with') !== 'nexus' || request.headers.get('origin') !== publicOrigin
  );
}

/**
 * JMAP pass-through of the BFF (ADR-0021): attaches the session's access token for the mail
 * resource and streams bodies both ways, so uploads, downloads and push are never buffered.
 */
export async function proxyJmap(request: Request, context: ProxyContext): Promise<Response> {
  const url = new URL(request.url);
  if (!ALLOWED.some((pattern) => pattern.test(url.pathname))) return problem(404, 'about:blank', 'Not Found');
  if (crossSiteRejected(request, context.publicOrigin))
    return problem(403, 'about:blank', 'Cross-site request refused');
  if (!context.sessionId) return problem(401, 'about:blank', 'Sign-in required');
  let token: string;
  try {
    token = await context.sessions.accessToken(context.sessionId, 'urn:nexus:mail', context.oidc);
  } catch (error) {
    if (error instanceof SessionExpiredError) return problem(401, 'about:blank', 'Sign-in required');
    throw error;
  }
  const headers = new Headers({ authorization: `Bearer ${token}` });
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const upstream = await (context.fetch ?? fetch)(
    `${context.jmapUrl.replace(/\/+$/, '')}${url.pathname}${url.search}`,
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
  // Redirects of the mail server (`/.well-known/jmap` → `/jmap/session`) point at its own
  // origin and scheme; the browser must stay on the webmail.
  const location = responseHeaders.get('location');
  if (location !== null) {
    const target = new URL(location, context.jmapUrl);
    responseHeaders.set('location', `${context.publicOrigin}${target.pathname}${target.search}`);
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}
