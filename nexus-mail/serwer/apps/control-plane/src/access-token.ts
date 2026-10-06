import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { AppConfig } from './config.js';
import type { AccessTokenVerifier } from './tokens.js';

/** Scope Nexus Accounts grants to services that may administer mailboxes. */
export const MAIL_ADMIN_SCOPE = 'mail:admin';
/** Scope of a signed-in person managing their own mailboxes (Account Center, ADR-0022). */
export const MAILBOXES_SCOPE = 'mailboxes';

/**
 * Verifies access tokens of Nexus Accounts (ES256 JWT, `at+jwt`) for the control-plane audience and
 * returns who is calling; any failure — signature, issuer, audience, expiry — yields null. Scopes are
 * checked by the guard of each route.
 */
export function accessTokenVerifier(config: AppConfig, keys?: JWTVerifyGetKey): AccessTokenVerifier {
  const issuer = config.ACCOUNTS_ISSUER;
  if (!issuer) return () => Promise.resolve(null);
  const keySet = keys ?? createRemoteJWKSet(new URL(`${issuer.replace(/\/+$/, '')}/jwks`));
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, keySet, {
        issuer,
        audience: config.CONTROL_PLANE_AUDIENCE,
        algorithms: ['ES256'],
        typ: 'at+jwt',
      });
      if (typeof payload.sub !== 'string' && typeof payload['client_id'] !== 'string') return null;
      return {
        subject: typeof payload.sub === 'string' ? payload.sub : null,
        clientId: typeof payload['client_id'] === 'string' ? payload['client_id'] : null,
        scopes: typeof payload['scope'] === 'string' ? payload['scope'].split(' ') : [],
        ...(typeof payload['account_created_at'] === 'number'
          ? { accountCreatedAt: new Date(payload['account_created_at'] * 1000) }
          : {}),
      };
    } catch {
      return null;
    }
  };
}
