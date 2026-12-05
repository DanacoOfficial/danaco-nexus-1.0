// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/routes.ts
// Responsibility:   Implements routes.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type AuthContext,
  completeLogin,
  cookieHeader,
  cookieNames,
  logout,
  readCookie,
  startLogin,
} from './auth.js';
import { OidcError } from './oidc.js';
import { limitRequest, ROUTE_LIMITS, type RequestLimits } from './rate-limit.js';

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
export function authRoutes(
  context: () => { auth: AuthContext; publicOrigin: string; limits?: RequestLimits },
): AuthRoutes {
  return {
    async login(request) {
      const refused = await limitRequest(context().limits, request, ROUTE_LIMITS.login);
      if (refused) return refused;
      const started = await startLogin(context().auth, new URL(request.url).searchParams.get('returnTo'));
      return redirect(started.location, [cookieHeader(started.cookie)]);
    },

    async callback(request) {
      const { auth, limits } = context();
      const refused = await limitRequest(limits, request, ROUTE_LIMITS.callback);
      if (refused) return refused;
      const names = auth.cookies ?? cookieNames();
      const home = auth.publicUrl.replace(/\/+$/, '');
      try {
        const { sessionId, returnTo } = await completeLogin(
          auth,
          new URL(request.url),
          readCookie(request.headers.get('cookie'), names.login),
        );
        return redirect(`${home}${returnTo}`, [
          cookieHeader({ name: names.session, value: sessionId, maxAgeSeconds: auth.sessions.ttl }),
          clear(names.login),
        ]);
      } catch (error) {
        if (!(error instanceof OidcError)) throw error;
        return redirect(`${home}/signed-out?reason=${encodeURIComponent(error.code)}`, [clear(names.login)]);
      }
    },

    async signOut(request) {
      const { auth, publicOrigin } = context();
      if (crossSiteRejected(request, publicOrigin)) return new Response(null, { status: 403 });
      const session = (auth.cookies ?? cookieNames()).session;
      const location = await logout(auth, readCookie(request.headers.get('cookie'), session));
      return Response.json(
        { location },
        { headers: { 'set-cookie': clear(session), 'cache-control': 'no-store' } },
      );
    },

    /** Identity of the signed-in user for the UI; never includes tokens. */
    async me(request) {
      const { auth } = context();
      const session = await auth.sessions.get(
        readCookie(request.headers.get('cookie'), (auth.cookies ?? cookieNames()).session),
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
