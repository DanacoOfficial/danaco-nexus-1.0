// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/server/handlers.ts
// Responsibility:   Implements handlers.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { authRoutes, readCookie } from '@nexus-mail/bff';
import { COOKIES } from './cookies';
import { proxyAdmin } from './admin-proxy';
import { runtime } from './runtime';

const routes = authRoutes(runtime);

export const login = routes.login;
export const callback = routes.callback;
export const signOut = routes.signOut;
export const me = routes.me;

/** `/api/admin/{path}` — the admin API with the session's portal token. */
export function admin(request: Request, path: string): Promise<Response> {
  const { auth, adminApiUrl, publicOrigin, fetch } = runtime();
  return proxyAdmin(request, path, {
    sessions: auth.sessions,
    oidc: auth.oidc,
    adminApiUrl,
    publicOrigin,
    sessionId: readCookie(request.headers.get('cookie'), COOKIES.session),
    ...(fetch ? { fetch } : {}),
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
