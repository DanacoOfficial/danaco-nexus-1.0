import { type AuthContext, type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { Redis } from 'ioredis';
import { adminConfig } from './config';
import { COOKIES } from './cookies';

export interface AdminRuntime {
  auth: AuthContext;
  adminApiUrl: string;
  homeAccountUrl: string;
  publicOrigin: string;
  fetch?: typeof fetch;
}

let current: AdminRuntime | null = null;

/** Builds the process-wide collaborators from the environment on first use. */
export function runtime(): AdminRuntime {
  if (current) return current;
  const config = adminConfig();
  const key = Buffer.from(config.SESSION_KEY, 'base64');
  const kv: KeyValue = new Redis(config.VALKEY_URL, { maxRetriesPerRequest: 3 });
  const sessions = new SessionStore(kv, key, config.SESSION_TTL_DAYS * 86_400);
  const oidc = new OidcClient(config.HOME_ISSUER, config.OIDC_CLIENT_ID);
  current = {
    auth: { oidc, sessions, key, publicUrl: config.PUBLIC_URL, cookies: COOKIES },
    adminApiUrl: config.ADMIN_API_URL,
    homeAccountUrl: config.HOME_ACCOUNT_URL ?? `${config.HOME_ISSUER.replace(/\/+$/, '')}/konto`,
    publicOrigin: new URL(config.PUBLIC_URL).origin,
  };
  return current;
}

/** Replaces the collaborators (tests). */
export function useRuntime(replacement: AdminRuntime | null): void {
  current = replacement;
}
