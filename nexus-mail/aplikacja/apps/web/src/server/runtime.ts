import {
  type AuthContext,
  controlPlaneMailTokens,
  type KeyValue,
  type MailTokenExchange,
  OidcClient,
  type RequestLimits,
  SessionStore,
  trustedProxyHops,
} from '@nexus-mail/bff';
import { Redis } from 'ioredis';
import { type BookingGrants, controlPlaneBookingGrants } from './booking';
import { webConfig } from './config';

export interface Runtime {
  auth: AuthContext;
  mailTokens: MailTokenExchange;
  jmapUrl: string;
  publicOrigin: string;
  accountCenterUrl: string;
  controlPlaneUrl: string;
  /** Base URL of the assistant service, or null when it is not deployed. */
  assistantUrl: string | null;
  /** Public host of the mail server for other programs, or null when it follows from the mailbox address. */
  mailPublicHost?: string | null;
  /** Consent and token of booking pages in the control plane (ADR-0076); null without a service token. */
  bookingGrants?: BookingGrants | null;
  /** Rate limits per client address (ADR-0081); absent in tests and loopback development. */
  limits?: RequestLimits;
  fetch?: typeof fetch;
}

let current: Runtime | null = null;

/** Builds the process-wide collaborators from the environment on first use. */
export function runtime(): Runtime {
  if (current) return current;
  const config = webConfig();
  const key = Buffer.from(config.SESSION_KEY, 'base64');
  const valkey = new Redis(config.VALKEY_URL, { maxRetriesPerRequest: 3 });
  const kv: KeyValue = valkey;
  const sessions = new SessionStore(kv, key, config.SESSION_TTL_DAYS * 86_400);
  const oidc = new OidcClient(config.HOME_ISSUER, config.OIDC_CLIENT_ID);
  current = {
    auth: {
      oidc,
      sessions,
      key,
      publicUrl: config.PUBLIC_URL,
    },
    // Counters live in the same Valkey as the sessions; the address of the client follows from TRUSTED_PROXY_HOPS.
    limits: { counters: valkey, hops: trustedProxyHops() },
    mailTokens: controlPlaneMailTokens(config.CONTROL_PLANE_URL),
    controlPlaneUrl: config.CONTROL_PLANE_URL,
    jmapUrl: config.JMAP_URL,
    publicOrigin: new URL(config.PUBLIC_URL).origin,
    accountCenterUrl: config.ACCOUNT_CENTER_URL,
    assistantUrl: config.ASSISTANT_URL ?? null,
    mailPublicHost: config.MAIL_PUBLIC_HOST ?? null,
    bookingGrants: config.BOOKING_SERVICE_TOKEN
      ? controlPlaneBookingGrants(config.CONTROL_PLANE_URL, config.BOOKING_SERVICE_TOKEN)
      : null,
  };
  return current;
}

/** Replaces the collaborators (tests and the E2E harness). */
export function useRuntime(replacement: Runtime | null): void {
  current = replacement;
}
