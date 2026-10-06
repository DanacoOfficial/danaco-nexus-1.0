import { type AuthContext, type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { Redis } from 'ioredis';
import { ASSISTANT_RESOURCE } from './assistant';
import { webConfig } from './config';

export interface Runtime {
  auth: AuthContext;
  jmapUrl: string;
  publicOrigin: string;
  /** Base URL of the assistant service, or null when it is not deployed. */
  assistantUrl: string | null;
  fetch?: typeof fetch;
}

let current: Runtime | null = null;

/**
 * Resources and scopes requested at sign-in. The assistant token is obtained later with the refresh
 * token, so the assistant resource and scope must be granted at sign-in when the assistant is deployed.
 */
export function signInRequest(withAssistant: boolean): Pick<AuthContext, 'resources' | 'scope'> {
  return withAssistant
    ? {
        resources: ['urn:nexus:mail', 'urn:nexus:accounts', ASSISTANT_RESOURCE],
        scope: 'openid email profile offline_access mail account assistant',
      }
    : { resources: ['urn:nexus:mail', 'urn:nexus:accounts'] };
}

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
      ...signInRequest(config.ASSISTANT_URL !== undefined),
    },
    jmapUrl: config.JMAP_URL,
    publicOrigin: new URL(config.PUBLIC_URL).origin,
    assistantUrl: config.ASSISTANT_URL ?? null,
  };
  return current;
}

/** Replaces the collaborators (tests and the E2E harness). */
export function useRuntime(replacement: Runtime | null): void {
  current = replacement;
}
