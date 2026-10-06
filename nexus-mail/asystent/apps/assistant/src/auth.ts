import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { AppConfig } from './config.js';

/** Scope of the `urn:nexus:assistant` resource in Nexus Accounts. */
export const ASSISTANT_SCOPE = 'assistant';

export interface Caller {
  subject: string;
}

export type TokenVerifier = (token: string) => Promise<Caller | null>;

/**
 * Verifies access tokens of Nexus Accounts (ES256 `at+jwt`) issued for the assistant audience, the
 * same way the control plane does; any failure — signature, issuer, audience, expiry — yields null.
 */
export function tokenVerifier(config: AppConfig, keys?: JWTVerifyGetKey): TokenVerifier {
  const issuer = config.ACCOUNTS_ISSUER;
  const keySet = keys ?? createRemoteJWKSet(new URL(`${issuer.replace(/\/+$/, '')}/jwks`));
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, keySet, {
        issuer,
        audience: config.ASSISTANT_AUDIENCE,
        algorithms: ['ES256'],
        typ: 'at+jwt',
      });
      const scopes = typeof payload['scope'] === 'string' ? payload['scope'].split(' ') : [];
      if (!scopes.includes(ASSISTANT_SCOPE)) return null;
      return typeof payload.sub === 'string' ? { subject: payload.sub } : null;
    } catch {
      return null;
    }
  };
}

export function bearerToken(header: string | undefined): string | null {
  const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(header ?? '');
  return match?.[1] ?? null;
}
