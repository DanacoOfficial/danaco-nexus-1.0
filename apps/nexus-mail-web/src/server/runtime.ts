// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/runtime.ts
// Responsibility:   Implements runtime.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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
  /** Null without the assistant service. */
  assistantUrl: string | null;
  mailPublicHost?: string | null;
  bookingGrants?: BookingGrants | null;
  /** Absent: routes are not rate limited (tests, `REQUEST_LIMITS=off`). */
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
    ...(config.REQUEST_LIMITS === 'on' ? { limits: { counters: valkey, hops: trustedProxyHops() } } : {}),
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
