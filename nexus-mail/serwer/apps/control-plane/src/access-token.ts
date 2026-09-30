import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { AppConfig } from './config.js';
import type { AccessTokenVerifier } from './tokens.js';

/** Scope Nexus Accounts grants to services that may administer mailboxes. */
export const MAIL_ADMIN_SCOPE = 'mail:admin';

/**
 * Verifies access tokens of Nexus Accounts (ES256 JWT, `at+jwt`) for the control-plane audience and
 * returns the calling client id; any failure — signature, issuer, audience, expiry, scope — yields null.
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
      const scopes = typeof payload['scope'] === 'string' ? payload['scope'].split(' ') : [];
      if (!scopes.includes(MAIL_ADMIN_SCOPE)) return null;
      return typeof payload['client_id'] === 'string' ? payload['client_id'] : String(payload.sub);
    } catch {
      return null;
    }
  };
}
