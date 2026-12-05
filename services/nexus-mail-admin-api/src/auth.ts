// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/auth.ts
// Responsibility:   Implements auth.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { AppConfig } from './config.js';

/** Scope of Nexus Home tokens for Nexus Mail; it only admits the caller, roles decide (ADR-0025). */
export const MAIL_SCOPE = 'nexus.mail';

export type TokenVerifier = (token: string) => Promise<string | null>;

/** Verifies Nexus Home access tokens of the portal client and returns the account (`sub`), or null. */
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
      if (!scopes.includes(MAIL_SCOPE) || typeof payload.sub !== 'string') return null;
      if (typeof clientId !== 'string' || !config.HOME_CLIENTS.includes(clientId)) return null;
      return payload.sub;
    } catch {
      return null;
    }
  };
}

export function bearerToken(header: string | undefined): string | null {
  return /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(header ?? '')?.[1] ?? null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
