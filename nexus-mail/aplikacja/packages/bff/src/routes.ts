import {
  type AuthContext,
  completeLogin,
  cookieHeader,
  LOGIN_COOKIE,
  logout,
  readCookie,
  SESSION_COOKIE,
  startLogin,
} from './auth.js';
import { OidcError } from './oidc.js';

/**
 * Cross-site request protection for state-changing calls: the custom header cannot be sent by a
 * form of another site, and `Origin` must be the application itself.
 */
export function crossSiteRejected(request: Request, publicOrigin: string): boolean {
  if (request.method === 'GET' || request.method === 'HEAD') return false;
  return (
    request.headers.get('x-requested-with') !== 'nexus' || request.headers.get('origin') !== publicOrigin
  );
}

function redirect(location: string, cookies: string[] = []): Response {
  const headers = new Headers({ location, 'cache-control': 'no-store' });
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return new Response(null, { status: 302, headers });
}

const clear = (name: string) => cookieHeader({ name, value: '', maxAgeSeconds: 0 });

type Route = (request: Request) => Promise<Response>;

export interface AuthRoutes {
  login: Route;
  callback: Route;
  signOut: Route;
  me: Route;
}

/** Sign-in, callback, sign-out and identity routes shared by the web applications (ADR-0021). */
export function authRoutes(context: () => { auth: AuthContext; publicOrigin: string }): AuthRoutes {
  return {
    async login(request) {
      const started = await startLogin(context().auth, new URL(request.url).searchParams.get('returnTo'));
      return redirect(started.location, [cookieHeader(started.cookie)]);
    },

    async callback(request) {
      const { auth } = context();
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
    },

    async signOut(request) {
      const { auth, publicOrigin } = context();
      if (crossSiteRejected(request, publicOrigin)) return new Response(null, { status: 403 });
      const location = await logout(auth, readCookie(request.headers.get('cookie'), SESSION_COOKIE));
      return Response.json(
        { location },
        { headers: { 'set-cookie': clear(SESSION_COOKIE), 'cache-control': 'no-store' } },
      );
    },

    /** Identity of the signed-in user for the UI; never includes tokens. */
    async me(request) {
      const session = await context().auth.sessions.get(
        readCookie(request.headers.get('cookie'), SESSION_COOKIE),
      );
      if (!session)
        return Response.json({ signedIn: false }, { status: 401, headers: { 'cache-control': 'no-store' } });
      return Response.json(
        { signedIn: true, subject: session.subject, email: session.email, name: session.name },
        { headers: { 'cache-control': 'no-store' } },
      );
    },
  };
}
