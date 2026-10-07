import { authRoutes, readCookie, SESSION_COOKIE } from '@nexus-mail/bff';
import { proxyAssistant } from './assistant';
import { proxyImage } from './image-proxy';
import { proxyJmap } from './proxy';
import { renderEmail } from './render';
import { runtime } from './runtime';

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
      ...(fetch ? { fetch } : {}),
    },
  );
}

/** `/api/image-proxy?url=…` — remote message images, only for signed-in users. */
export async function imageProxy(request: Request): Promise<Response> {
  const { auth } = runtime();
  const session = await auth.sessions.get(readCookie(request.headers.get('cookie'), SESSION_COOKIE));
  if (!session) return new Response(null, { status: 401 });
  return proxyImage(new URL(request.url).searchParams.get('url'));
}
