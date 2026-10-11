import { homeSecurityUrl } from '@nexus-mail/design-system/web';
import { deviceKey } from './device';
import { type AuthContext, type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { COOKIES } from './cookies';
import { Redis } from 'ioredis';
import { centerConfig } from './config';
import type { MailboxContext } from './mailboxes';
import type { Counters } from './rate-limit';

export interface CenterRuntime {
  auth: AuthContext;
  mailboxes: MailboxContext;
  publicOrigin: string;
  webmailUrl: string;
  homeAccountUrl: string;
  /** The security section of the Nexus account settings (password, address, signed-in apps). */
  homeSecurityUrl: string;
  /** Key signing the persistent device cookie. */
  deviceKey: Buffer;
  domains: string[];
  counters: Counters;
  /** Site key of the captcha widget; null or absent while the captcha is off. */
  captchaSiteKey?: string | null;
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
  const oidc = new OidcClient(config.HOME_ISSUER, config.OIDC_CLIENT_ID);
  current = {
    auth: { oidc, sessions, key, publicUrl: config.PUBLIC_URL, cookies: COOKIES },
    mailboxes: { sessions, oidc, controlPlaneUrl: config.CONTROL_PLANE_URL, fetch: globalThis.fetch },
    publicOrigin: new URL(config.PUBLIC_URL).origin,
    webmailUrl: config.WEBMAIL_URL,
    homeAccountUrl: config.HOME_ACCOUNT_URL,
    homeSecurityUrl: homeSecurityUrl(config.HOME_ACCOUNT_URL),
    deviceKey: deviceKey(key),
    domains: config.MAIL_DOMAINS,
    counters: valkey,
    captchaSiteKey: config.CAPTCHA_SITE_KEY ?? null,
  };
  return current;
}

/** Replaces the collaborators (tests). */
export function useRuntime(replacement: CenterRuntime | null): void {
  current = replacement;
}
