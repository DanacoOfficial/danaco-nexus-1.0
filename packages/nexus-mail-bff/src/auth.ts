// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-bff/src/auth.ts
// Responsibility:   Implements auth.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { open, pkcePair, randomToken, seal } from './crypto.js';
import { OidcError, type OidcClient } from './oidc.js';
import { HOME_TOKEN, SessionStore } from './session.js';

export const SESSION_COOKIE = '__Host-nm_session';
export const LOGIN_COOKIE = '__Host-nm_login';

/** Names of the session and sign-in cookies of one application. */
export interface CookieNames {
  session: string;
  login: string;
}

/**
 * Cookie names of an application. Applications sharing one host (webmail at the root, settings and the
 * admin portal under their own paths) need their own names, because `__Host-` cookies are host-wide.
 */
export function cookieNames(application?: string): CookieNames {
  if (!application) return { session: SESSION_COOKIE, login: LOGIN_COOKIE };
  if (!/^[a-z][a-z0-9-]*$/.test(application)) throw new Error(`Invalid application name: ${application}`);
  return { session: `__Host-nm_${application}_session`, login: `__Host-nm_${application}_login` };
}
const LOGIN_TTL_MS = 10 * 60_000;

interface LoginTransaction {
  state: string;
  nonce: string;
  verifier: string;
  returnTo: string;
  createdAt: number;
}

export interface AuthContext {
  oidc: OidcClient;
  sessions: SessionStore;
  key: Buffer;
  publicUrl: string;
  /** Requested scopes; the Nexus Mail scopes (`HOME_SCOPE`) when omitted. */
  scope?: string;
  /** Cookie names of the application; the webmail names (`cookieNames()`) when omitted. */
  cookies?: CookieNames;
  now?: () => number;
}

export interface CookieSpec {
  name: string;
  value: string;
  maxAgeSeconds: number;
}

/** Cookie attributes of every BFF cookie: first-party, HTTPS only, invisible to scripts. */
export function cookieHeader(cookie: CookieSpec): string {
  return `${cookie.name}=${cookie.value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${cookie.maxAgeSeconds}`;
}

export function readCookie(header: string | null, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}

/** Only same-site paths are accepted as a return target, so the login cannot redirect elsewhere. */
export function safeReturnPath(value: string | null): string {
  return value && /^\/(?![/\\])/.test(value) ? value : '/';
}

function redirectUri(publicUrl: string): string {
  return `${publicUrl.replace(/\/+$/, '')}/auth/callback`;
}

export async function startLogin(
  context: AuthContext,
  returnTo: string | null,
): Promise<{ location: string; cookie: CookieSpec }> {
  const { verifier, challenge } = pkcePair();
  const transaction: LoginTransaction = {
    state: randomToken(16),
    nonce: randomToken(16),
    verifier,
    returnTo: safeReturnPath(returnTo),
    createdAt: (context.now ?? Date.now)(),
  };
  const location = await context.oidc.authorizationUrl({
    redirectUri: redirectUri(context.publicUrl),
    challenge,
    state: transaction.state,
    nonce: transaction.nonce,
    ...(context.scope ? { scope: context.scope } : {}),
  });
  const name = (context.cookies ?? cookieNames()).login;
  return {
    location,
    cookie: {
      name,
      value: seal(context.key, JSON.stringify(transaction), name),
      maxAgeSeconds: LOGIN_TTL_MS / 1000,
    },
  };
}

/** Finishes the authorization code flow and opens a server-side session. */
export async function completeLogin(
  context: AuthContext,
  callback: URL,
  loginCookie: string | undefined,
): Promise<{ sessionId: string; returnTo: string }> {
  const now = (context.now ?? Date.now)();
  const error = callback.searchParams.get('error');
  if (error) throw new OidcError(error, 'The identity provider refused the sign-in');
  if (!loginCookie) throw new OidcError('login_expired', 'The sign-in request expired');
  let transaction: LoginTransaction;
  try {
    transaction = JSON.parse(
      open(context.key, loginCookie, (context.cookies ?? cookieNames()).login),
    ) as LoginTransaction;
  } catch {
    throw new OidcError('login_expired', 'The sign-in request expired');
  }
  if (now - transaction.createdAt > LOGIN_TTL_MS)
    throw new OidcError('login_expired', 'The sign-in request expired');
  if (callback.searchParams.get('state') !== transaction.state)
    throw new OidcError('state_mismatch', 'The sign-in response does not match');
  const code = callback.searchParams.get('code');
  if (!code) throw new OidcError('missing_code', 'The sign-in response has no code');
  const tokens = await context.oidc.exchangeCode(code, transaction.verifier, redirectUri(context.publicUrl));
  if (!tokens.id_token) throw new OidcError('invalid_id_token', 'The sign-in response has no ID token');
  const identity = await context.oidc.verifyIdToken(tokens.id_token, transaction.nonce);
  const sessionId = await context.sessions.create({
    subject: identity.sub,
    email: identity.email,
    name: identity.name,
    idToken: tokens.id_token,
    refreshToken: tokens.refresh_token ?? null,
    access: { [HOME_TOKEN]: SessionStore.accessFrom(tokens, now) },
    createdAt: now,
  });
  return { sessionId, returnTo: transaction.returnTo };
}

/** Ends the local session and, when the provider supports it, the provider session too. */
export async function logout(context: AuthContext, sessionId: string | undefined): Promise<string> {
  const home = `${context.publicUrl.replace(/\/+$/, '')}/`;
  if (!sessionId) return home;
  const session = await context.sessions.get(sessionId);
  await context.sessions.destroy(sessionId);
  if (!session) return home;
  return (await context.oidc.logoutUrl(session.idToken, home)) ?? home;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
