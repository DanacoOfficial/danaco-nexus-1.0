import {
  completeLogin,
  cookieHeader,
  LOGIN_COOKIE,
  logout,
  readCookie,
  SESSION_COOKIE,
  startLogin,
} from '@nexus-mail/bff';
import { OidcError } from '@nexus-mail/bff';
import { proxyImage } from './image-proxy';
import { crossSiteRejected, proxyJmap } from './proxy';
import { renderEmail } from './render';
import { runtime } from './runtime';

function redirect(location: string, cookies: string[] = [], status = 302): Response {
  const headers = new Headers({ location, 'cache-control': 'no-store' });
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return new Response(null, { status, headers });
}

const clear = (name: string) => cookieHeader({ name, value: '', maxAgeSeconds: 0 });

export async function login(request: Request): Promise<Response> {
  const { auth } = runtime();
  const started = await startLogin(auth, new URL(request.url).searchParams.get('returnTo'));
  return redirect(started.location, [cookieHeader(started.cookie)]);
}

export async function callback(request: Request): Promise<Response> {
  const { auth } = runtime();
  const home = auth.publicUrl.replace(/\/+$/, '');
  try {
    const { sessionId, returnTo } = await completeLogin(
      auth,
      new URL(request.url),
      readCookie(request.headers.get('cookie'), LOGIN_COOKIE),
    );
    return redirect(`${home}${returnTo}`, [
      cookieHeader({ name: SESSION_COOKIE, value: sessionId, maxAgeSeconds: auth.sessions.ttl }),
      clear(LOGIN_COOKIE),
    ]);
  } catch (error) {
    if (!(error instanceof OidcError)) throw error;
    return redirect(`${home}/signed-out?reason=${encodeURIComponent(error.code)}`, [clear(LOGIN_COOKIE)]);
  }
}

export async function signOut(request: Request): Promise<Response> {
  const { auth, publicOrigin } = runtime();
  if (crossSiteRejected(request, publicOrigin)) return new Response(null, { status: 403 });
  const location = await logout(auth, readCookie(request.headers.get('cookie'), SESSION_COOKIE));
  return Response.json(
    { location },
    { headers: { 'set-cookie': clear(SESSION_COOKIE), 'cache-control': 'no-store' } },
  );
}

/** Identity of the signed-in user for the UI; never includes tokens. */
export async function me(request: Request): Promise<Response> {
  const { auth } = runtime();
  const session = await auth.sessions.get(readCookie(request.headers.get('cookie'), SESSION_COOKIE));
  if (!session)
    return Response.json({ signedIn: false }, { status: 401, headers: { 'cache-control': 'no-store' } });
  return Response.json(
    { signedIn: true, subject: session.subject, email: session.email, name: session.name },
    { headers: { 'cache-control': 'no-store' } },
  );
}

export function jmap(request: Request): Promise<Response> {
  const { auth, jmapUrl, publicOrigin, fetch } = runtime();
  return proxyJmap(request, {
    sessions: auth.sessions,
    oidc: auth.oidc,
    jmapUrl,
    publicOrigin,
    sessionId: readCookie(request.headers.get('cookie'), SESSION_COOKIE),
    ...(fetch ? { fetch } : {}),
  });
}

/** `/api/render?account=…&email=…&remote=1&theme=dark` — the reader frame document. */
export function render(request: Request): Promise<Response> {
  const { auth, jmapUrl, publicOrigin, fetch } = runtime();
  const query = new URL(request.url).searchParams;
  return renderEmail(
    query.get('account') ?? '',
    query.get('email') ?? '',
    query.get('remote') === '1',
    query.get('theme') === 'dark' ? 'dark' : 'light',
    {
      sessions: auth.sessions,
      oidc: auth.oidc,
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
