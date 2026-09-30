import { type AuthContext, type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { Redis } from 'ioredis';
import { webConfig } from './config';

export interface Runtime {
  auth: AuthContext;
  jmapUrl: string;
  publicOrigin: string;
  fetch?: typeof fetch;
}

let current: Runtime | null = null;

/** Builds the process-wide collaborators from the environment on first use. */
export function runtime(): Runtime {
  if (current) return current;
  const config = webConfig();
  const key = Buffer.from(config.SESSION_KEY, 'base64');
  const kv: KeyValue = new Redis(config.VALKEY_URL, { maxRetriesPerRequest: 3 });
  const sessions = new SessionStore(kv, key, config.SESSION_TTL_DAYS * 86_400);
  const oidc = new OidcClient(config.ACCOUNTS_ISSUER, config.OIDC_CLIENT_ID);
  current = {
    auth: {
      oidc,
      sessions,
      key,
      publicUrl: config.PUBLIC_URL,
      resources: ['urn:nexus:mail', 'urn:nexus:accounts'],
    },
    jmapUrl: config.JMAP_URL,
    publicOrigin: new URL(config.PUBLIC_URL).origin,
  };
  return current;
}

/** Replaces the collaborators (tests and the E2E harness). */
export function useRuntime(replacement: Runtime | null): void {
  current = replacement;
}
