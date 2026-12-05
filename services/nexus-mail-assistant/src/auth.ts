// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/auth.ts
// Responsibility:   Implements auth.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { AppConfig } from './config.js';

/** Scope of Nexus Home access tokens for Nexus Mail (audience `nexus-mail`). */
export const MAIL_SCOPE = 'nexus.mail';

/** Scope that lets the same token speak to the Nexus assistant (audience `nexus-api`). */
export const ASSISTANT_SCOPE = 'nexus.assistant';

export interface Caller {
  subject: string;
  scopes: readonly string[];
}

export type TokenVerifier = (token: string) => Promise<Caller | null>;

/**
 * Verifies Nexus Home access tokens (ES256 `at+jwt`) of the Nexus Mail clients, the same way the
 * control plane does; any failure — signature, issuer, audience, expiry, scope, client — yields null.
 */
export function tokenVerifier(
  config: Pick<AppConfig, 'HOME_ISSUER' | 'HOME_AUDIENCE' | 'HOME_CLIENTS'>,
  keys?: JWTVerifyGetKey,
): TokenVerifier {
  const issuer = config.HOME_ISSUER.replace(/\/+$/, '');
  const keySet = keys ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, keySet, {
        issuer,
        audience: config.HOME_AUDIENCE,
        algorithms: ['ES256'],
        typ: 'at+jwt',
        requiredClaims: ['exp', 'sub', 'client_id'],
      });
      const scopes = typeof payload['scope'] === 'string' ? payload['scope'].split(' ') : [];
      const clientId = payload['client_id'];
      if (!scopes.includes(MAIL_SCOPE) || typeof clientId !== 'string') return null;
      if (!config.HOME_CLIENTS.includes(clientId)) return null;
      return typeof payload.sub === 'string' ? { subject: payload.sub, scopes } : null;
    } catch {
      return null;
    }
  };
}

export function bearerToken(header: string | undefined): string | null {
  const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(header ?? '');
  return match?.[1] ?? null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
