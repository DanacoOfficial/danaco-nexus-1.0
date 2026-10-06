import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { AppConfig } from './config.js';

/** Scope of the `urn:nexus:admin` resource: it only admits the caller; roles decide (ADR-0025). */
export const PORTAL_SCOPE = 'portal';

export type TokenVerifier = (token: string) => Promise<string | null>;

/** Verifies portal access tokens of Nexus Accounts and returns the subject, or null. */
export function tokenVerifier(
  config: Pick<AppConfig, 'ACCOUNTS_ISSUER' | 'ADMIN_AUDIENCE'>,
  keys?: JWTVerifyGetKey,
): TokenVerifier {
  const issuer = config.ACCOUNTS_ISSUER;
  const keySet = keys ?? createRemoteJWKSet(new URL(`${issuer.replace(/\/+$/, '')}/jwks`));
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, keySet, {
        issuer,
        audience: config.ADMIN_AUDIENCE,
        algorithms: ['ES256'],
        typ: 'at+jwt',
      });
      const scopes = typeof payload['scope'] === 'string' ? payload['scope'].split(' ') : [];
      if (!scopes.includes(PORTAL_SCOPE) || typeof payload.sub !== 'string') return null;
      return payload.sub;
    } catch {
      return null;
    }
  };
}

export function bearerToken(header: string | undefined): string | null {
  return /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(header ?? '')?.[1] ?? null;
}
