// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/home.ts
// Responsibility:   Implements home.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import { z } from 'zod';
import type { AppConfig } from './config.js';
import type { AccessTokenVerifier, HomeAccess, HomeAccounts, LogoutTokenVerifier } from './tokens.js';

/** Scope of Nexus Home access tokens for Nexus Mail (audience `nexus-mail`). */
export const MAIL_SCOPE = 'nexus.mail';
const APPLICATION = 'nexus-mail';

type HomeConfig = Pick<AppConfig, 'HOME_ISSUER' | 'HOME_AUDIENCE' | 'HOME_CLIENTS' | 'HOME_APP_KEY'>;

const base = (issuer: string) => issuer.replace(/\/+$/, '');

/**
 * Verifies Nexus Home access tokens (ES256 `at+jwt`, RFC 9068) with Home's key set: issuer, audience,
 * expiry, the `nexus.mail` scope and a Nexus Mail client. Any failure yields null.
 */
export function homeTokenVerifier(config: HomeConfig, keys?: JWTVerifyGetKey): AccessTokenVerifier {
  const keySet = keys ?? createRemoteJWKSet(new URL(`${base(config.HOME_ISSUER)}/.well-known/jwks.json`));
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, keySet, {
        issuer: base(config.HOME_ISSUER),
        audience: config.HOME_AUDIENCE,
        algorithms: ['ES256'],
        typ: 'at+jwt',
        requiredClaims: ['exp', 'sub', 'client_id'],
      });
      const scopes = typeof payload['scope'] === 'string' ? payload['scope'].split(' ') : [];
      const clientId = payload['client_id'];
      if (typeof payload.sub !== 'string' || typeof clientId !== 'string') return null;
      if (!scopes.includes(MAIL_SCOPE) || !config.HOME_CLIENTS.includes(clientId)) return null;
      const sessionId = typeof payload['sid'] === 'string' && payload['sid'] !== '' ? payload['sid'] : null;
      return { subject: payload.sub, clientId, scopes, sessionId };
    } catch {
      return null;
    }
  };
}

const BACKCHANNEL_EVENT = 'http://schemas.openid.net/event/backchannel-logout';
/** Home repeats a delivery for about an hour; older logout tokens are not honoured. */
const LOGOUT_TOKEN_MAX_AGE = '2h';

/**
 * Verifies a back-channel logout token of Nexus Home: ES256 `logout+jwt` of Home's key set for one of the
 * Nexus Mail clients, carrying the logout event, a `jti`, and `sub` or `sid` but no `nonce`.
 */
export function homeLogoutVerifier(config: HomeConfig, keys?: JWTVerifyGetKey): LogoutTokenVerifier {
  const keySet = keys ?? createRemoteJWKSet(new URL(`${base(config.HOME_ISSUER)}/.well-known/jwks.json`));
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, keySet, {
        issuer: base(config.HOME_ISSUER),
        audience: config.HOME_CLIENTS,
        algorithms: ['ES256'],
        typ: 'logout+jwt',
        requiredClaims: ['iat', 'jti', 'events'],
        maxTokenAge: LOGOUT_TOKEN_MAX_AGE,
      });
      const events = payload['events'];
      const hasEvent = typeof events === 'object' && events !== null && BACKCHANNEL_EVENT in events;
      const subject = typeof payload.sub === 'string' ? payload.sub : null;
      const sessionId = typeof payload['sid'] === 'string' && payload['sid'] !== '' ? payload['sid'] : null;
      if (!hasEvent || 'nonce' in payload || (subject === null && sessionId === null)) return null;
      if (typeof payload.jti !== 'string' || typeof payload.iat !== 'number') return null;
      return { jti: payload.jti, subject, sessionId, issuedAt: new Date(payload.iat * 1000) };
    } catch {
      return null;
    }
  };
}

const AccessSchema = z.object({
  sub: z.string(),
  dostep: z.boolean(),
  powod: z.enum(['konto_nieznane', 'konto_nieaktywne']).nullable(),
  email: z.string().nullable(),
  name: z.string().nullable(),
});

export class HomeUnavailableError extends Error {
  constructor(readonly status: number) {
    super(`Nexus Home answered HTTP ${status}`);
    this.name = 'HomeUnavailableError';
  }
}

/** A malformed answer of Home is an upstream failure, not a validation error of the caller's request. */
async function access(response: Response): Promise<HomeAccess> {
  const result = AccessSchema.safeParse(await response.json().catch(() => null));
  if (!result.success) throw new HomeUnavailableError(response.status);
  const parsed = result.data;
  return {
    subject: parsed.sub,
    access: parsed.dostep,
    reason: parsed.powod,
    email: parsed.email,
    name: parsed.name,
  };
}

/** `/api/access` of Nexus Home: with the person's token, or with the application key and `sub`. */
export function homeAccounts(config: HomeConfig, fetchImpl: typeof fetch = fetch): HomeAccounts {
  const ask = async (path: string, bearer: string): Promise<Response> => {
    try {
      return await fetchImpl(`${base(config.HOME_ISSUER)}${path}`, {
        headers: { authorization: `Bearer ${bearer}`, accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new HomeUnavailableError(0);
    }
  };
  return {
    async byToken(token) {
      const response = await ask(`/api/access/me?aplikacja=${APPLICATION}`, token);
      if (response.status === 401) return null;
      if (!response.ok) throw new HomeUnavailableError(response.status);
      return access(response);
    },
    async bySubject(subject) {
      const response = await ask(`/api/access/accounts/${encodeURIComponent(subject)}`, config.HOME_APP_KEY);
      if (!response.ok) throw new HomeUnavailableError(response.status);
      return access(response);
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
