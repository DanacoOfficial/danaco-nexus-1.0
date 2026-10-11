import { authRoutes, readCookie, SESSION_COOKIE } from '@nexus-mail/bff';
import { proxyAssistant } from './assistant';
import { externalAccountCallback, proxyControlPlane } from './control-plane';
import { proxyImage } from './image-proxy';
import { proxyJmap } from './proxy';
import { PRINT_LABELS, renderEmail } from './render';
import { runtime } from './runtime';
import { validImageLink } from './signed-image';

const routes = authRoutes(runtime);

export const login = routes.login;
export const callback = routes.callback;
export const signOut = routes.signOut;
export const me = routes.me;

export function jmap(request: Request): Promise<Response> {
  const { auth, mailTokens, jmapUrl, publicOrigin, fetch } = runtime();
  return proxyJmap(request, {
    sessions: auth.sessions,
    oidc: auth.oidc,
    mailTokens,
    jmapUrl,
    publicOrigin,
    sessionId: readCookie(request.headers.get('cookie'), SESSION_COOKIE),
    ...(fetch ? { fetch } : {}),
  });
}

/** `POST /api/assistant/{task}` — the assistant with the session's token (ADR-0024). */
export function assistant(request: Request, task: string): Promise<Response> {
  const { auth, assistantUrl, publicOrigin, fetch } = runtime();
  return proxyAssistant(request, task, {
    sessions: auth.sessions,
    oidc: auth.oidc,
    assistantUrl,
    publicOrigin,
    sessionId: readCookie(request.headers.get('cookie'), SESSION_COOKIE),
    ...(fetch ? { fetch } : {}),
  });
}

function controlContext() {
  const { auth, controlPlaneUrl, publicOrigin, fetch } = runtime();
  return (request: Request) => ({
    sessions: auth.sessions,
    oidc: auth.oidc,
    controlPlaneUrl,
    publicOrigin,
    sessionId: readCookie(request.headers.get('cookie'), SESSION_COOKIE),
    ...(fetch ? { fetch } : {}),
  });
}

/** `/api/control/{path}` — person-level routes of the control plane with the session's token. */
export function control(request: Request, path: string): Promise<Response> {
  return proxyControlPlane(request, path, controlContext()(request));
}

/** `/auth/external/callback` — return of a person from a mail provider's consent page. */
export function externalCallback(request: Request): Promise<Response> {
  return externalAccountCallback(request, controlContext()(request));
}

/** `/api/render?account=…&email=…&remote=1&theme=dark` — the reader frame document. */
export function render(request: Request): Promise<Response> {
  const { auth, mailTokens, jmapUrl, publicOrigin, fetch } = runtime();
  const query = new URL(request.url).searchParams;
  return renderEmail(
    query.get('account') ?? '',
    query.get('email') ?? '',
    query.get('remote') === '1',
    query.get('theme') === 'dark' ? 'dark' : 'light',
    {
      sessions: auth.sessions,
      oidc: auth.oidc,
      mailTokens,
      jmapUrl,
      publicOrigin,
      sessionId: readCookie(request.headers.get('cookie'), SESSION_COOKIE),
      linkKey: auth.key,
      ...(fetch ? { fetch } : {}),
    },
    query.get('print') === '1' ? PRINT_LABELS[query.get('lang') === 'en' ? 'en' : 'pl'] : false,
  );
}

/**
 * `/api/image-proxy?url=…` — remote message images, only for signed-in users: the session cookie or
 * a link signed while the user's message was rendered (the sandboxed frame sends no cookie).
 */
export async function imageProxy(request: Request): Promise<Response> {
  const { auth } = runtime();
  const query = new URL(request.url).searchParams;
  if (!validImageLink(auth.key, query)) {
    const session = await auth.sessions.get(readCookie(request.headers.get('cookie'), SESSION_COOKIE));
    if (!session) return new Response(null, { status: 401 });
  }
  return proxyImage(query.get('url'));
}
