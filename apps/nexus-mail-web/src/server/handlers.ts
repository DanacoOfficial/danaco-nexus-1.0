// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/handlers.ts
// Responsibility:   Implements handlers.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  authRoutes,
  cookieHeader,
  limitRequest,
  readCookie,
  ROUTE_LIMITS,
  SESSION_COOKIE,
  startLogin,
} from '@nexus-mail/bff';
import { registrationUrl } from '@nexus-mail/domain';
import { proxyAssistant } from './assistant';
import { ownerBooking, publicBook, publicSlots } from './booking';
import { bookingStore } from './booking-store';
import { proxyFeed } from './feed-proxy';
import { externalAccountCallback, proxyControlPlane } from './control-plane';
import { proxyImage } from './image-proxy';
import { proxyKeyDirectory } from './key-directory';
import { proxyJmap } from './proxy';
import { PRINT_LABELS, renderEmail } from './render';
import { runtime } from './runtime';
import { validImageLink } from './signed-image';

const routes = authRoutes(runtime);

export const login = routes.login;
export const callback = routes.callback;
export const signOut = routes.signOut;
export const me = routes.me;

/**
 * `/auth/register` — creating an account (decisions 33 and 34). It is not a registration of this app: the person goes
 * to the registration page of Nexus Home, which makes the account (its address `…@nexus.mail.pl` is the mailbox) and
 * continues to the sign-in request of this app, so the webmail opens on the new account without a second login.
 */
export async function register(request: Request): Promise<Response> {
  const { auth, limits } = runtime();
  const refused = await limitRequest(limits, request, ROUTE_LIMITS.login);
  if (refused) return refused;
  const started = await startLogin(auth, new URL(request.url).searchParams.get('returnTo'));
  return new Response(null, {
    status: 302,
    headers: {
      location: registrationUrl(started.location),
      'set-cookie': cookieHeader(started.cookie),
      'cache-control': 'no-store',
    },
  });
}

export async function jmap(request: Request): Promise<Response> {
  const { auth, mailTokens, jmapUrl, publicOrigin, fetch, limits } = runtime();
  const refused = await limitRequest(limits, request, ROUTE_LIMITS.proxy);
  if (refused) return refused;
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
export async function control(request: Request, path: string): Promise<Response> {
  const refused = await limitRequest(runtime().limits, request, ROUTE_LIMITS.control);
  if (refused) return refused;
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

/**
 * `/api/key-directory?url=…` — a key from the Web Key Directory of another domain, for the signed-in person only:
 * the page may not connect to other hosts, so the server fetches it (well-known path, public hosts, bounded size).
 */
export async function keyDirectory(request: Request): Promise<Response> {
  const { auth, limits } = runtime();
  const session = await auth.sessions.get(readCookie(request.headers.get('cookie'), SESSION_COOKIE));
  if (!session) return new Response(null, { status: 401 });
  // The allowance of the control routes: a lookup is two requests per recipient, made while the person writes.
  const refused = await limitRequest(limits, request, ROUTE_LIMITS.control);
  if (refused) return refused;
  return proxyKeyDirectory(new URL(request.url).searchParams.get('url'));
}

function bookingContext(request: Request) {
  const { auth, jmapUrl, publicOrigin, fetch, bookingGrants } = runtime();
  return {
    store: bookingStore(),
    sessions: auth.sessions,
    oidc: auth.oidc,
    grants: bookingGrants ?? null,
    jmapUrl,
    publicOrigin,
    sessionId: readCookie(request.headers.get('cookie'), SESSION_COOKIE),
    visitor: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown',
    ...(fetch ? { fetch } : {}),
  };
}

/** `GET`, `PUT`, `DELETE /api/booking` — the signed-in person's booking page. */
export function bookingOwner(request: Request): Promise<Response> {
  return ownerBooking(request, bookingContext(request));
}

/** `GET /api/booking/{slug}?date=…` — public: the page and the free times of a day. */
export function bookingSlotsOf(request: Request, slug: string): Promise<Response> {
  return publicSlots(slug, new URL(request.url).searchParams.get('date'), bookingContext(request));
}

/** `POST /api/booking/{slug}` — public: books a time. */
export function bookingBook(request: Request, slug: string): Promise<Response> {
  return publicBook(request, slug, bookingContext(request));
}

/** `GET /api/calendar-feed?url=…` — a calendar published on the web, for the signed-in person's subscriptions. */
export async function calendarFeed(request: Request): Promise<Response> {
  const { auth } = runtime();
  const session = await auth.sessions.get(readCookie(request.headers.get('cookie'), SESSION_COOKIE));
  if (!session) return new Response(null, { status: 401 });
  return proxyFeed(new URL(request.url).searchParams.get('url'));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
