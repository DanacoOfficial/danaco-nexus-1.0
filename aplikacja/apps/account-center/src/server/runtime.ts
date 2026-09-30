import { type AuthContext, type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { Redis } from 'ioredis';
import { centerConfig, RESOURCES, SCOPE } from './config';
import type { MailboxContext } from './mailboxes';
import type { Counters } from './rate-limit';
import { serviceTokenSource } from './service-token';

export interface CenterRuntime {
  auth: AuthContext;
  mailboxes: MailboxContext;
  publicOrigin: string;
  webmailUrl: string;
  domains: string[];
  counters: Counters;
}

let current: CenterRuntime | null = null;

/** Builds the process-wide collaborators from the environment on first use. */
export function runtime(): CenterRuntime {
  if (current) return current;
  const config = centerConfig();
  const key = Buffer.from(config.SESSION_KEY, 'base64');
  const valkey = new Redis(config.VALKEY_URL, { maxRetriesPerRequest: 3 });
  const kv: KeyValue = valkey;
  const sessions = new SessionStore(kv, key, config.SESSION_TTL_DAYS * 86_400);
  const oidc = new OidcClient(config.ACCOUNTS_ISSUER, config.OIDC_CLIENT_ID);
  current = {
    auth: { oidc, sessions, key, publicUrl: config.PUBLIC_URL, resources: RESOURCES, scope: SCOPE },
    mailboxes: {
      sessions,
      oidc,
      controlPlaneUrl: config.CONTROL_PLANE_URL,
      accountsUrl: config.ACCOUNTS_URL,
      fetch: globalThis.fetch,
      serviceToken: serviceTokenSource({
        issuer: config.ACCOUNTS_ISSUER,
        clientId: config.SERVICE_CLIENT_ID,
        clientSecret: config.SERVICE_CLIENT_SECRET,
      }),
    },
    publicOrigin: new URL(config.PUBLIC_URL).origin,
    webmailUrl: config.WEBMAIL_URL,
    domains: config.MAIL_DOMAINS,
    counters: valkey,
  };
  return current;
}

/** Replaces the collaborators (tests). */
export function useRuntime(replacement: CenterRuntime | null): void {
  current = replacement;
}
