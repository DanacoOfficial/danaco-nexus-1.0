import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import { z } from 'zod';
import type { AppConfig } from './config.js';
import type { AccessTokenVerifier, HomeAccess, HomeAccounts } from './tokens.js';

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
      return { subject: payload.sub, clientId, scopes };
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

/** `/api/dostep` of Nexus Home: with the person's token, or with the application key and `sub`. */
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
      const response = await ask(`/api/dostep/ja?aplikacja=${APPLICATION}`, token);
      if (response.status === 401) return null;
      if (!response.ok) throw new HomeUnavailableError(response.status);
      return access(response);
    },
    async bySubject(subject) {
      const response = await ask(`/api/dostep/konta/${encodeURIComponent(subject)}`, config.HOME_APP_KEY);
      if (!response.ok) throw new HomeUnavailableError(response.status);
      return access(response);
    },
  };
}
