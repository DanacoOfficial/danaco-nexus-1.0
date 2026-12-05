// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/server/runtime.ts
// Responsibility:   Implements runtime.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type AuthContext,
  type KeyValue,
  OidcClient,
  type RequestLimits,
  SessionStore,
  trustedProxyHops,
} from '@nexus-mail/bff';
import { Redis } from 'ioredis';
import { adminConfig } from './config';
import { COOKIES } from './cookies';

export interface AdminRuntime {
  auth: AuthContext;
  adminApiUrl: string;
  homeAccountUrl: string;
  publicOrigin: string;
  /** Request limits of the sign-in routes; absent in tests. */
  limits?: RequestLimits;
  fetch?: typeof fetch;
}

let current: AdminRuntime | null = null;

/** Builds the process-wide collaborators from the environment on first use. */
export function runtime(): AdminRuntime {
  if (current) return current;
  const config = adminConfig();
  const key = Buffer.from(config.SESSION_KEY, 'base64');
  const valkey = new Redis(config.VALKEY_URL, { maxRetriesPerRequest: 3 });
  const kv: KeyValue = valkey;
  const sessions = new SessionStore(kv, key, config.SESSION_TTL_DAYS * 86_400);
  const oidc = new OidcClient(config.HOME_ISSUER, config.OIDC_CLIENT_ID);
  current = {
    auth: { oidc, sessions, key, publicUrl: config.PUBLIC_URL, cookies: COOKIES },
    adminApiUrl: config.ADMIN_API_URL,
    homeAccountUrl: config.HOME_ACCOUNT_URL ?? `${config.HOME_ISSUER.replace(/\/+$/, '')}/account`,
    publicOrigin: new URL(config.PUBLIC_URL).origin,
    limits: { counters: valkey, hops: trustedProxyHops() },
  };
  return current;
}

/** Replaces the collaborators (tests). */
export function useRuntime(replacement: AdminRuntime | null): void {
  current = replacement;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
