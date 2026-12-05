// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { baseEnv, loadConfig } from '@nexus/service-kit';
import { readFileSync } from 'node:fs';
import { z } from 'zod';

const optionalSecret = z.string().min(1).optional();
const csv = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );

export const accountEnvSchema = z.object({
  ...baseEnv,
  /** Current key-encryption key "<id>:<base64>" and previous ones for rotation (ADR-0015). */
  NEXUS_KEK: z.string().regex(/^[\w.-]+:[A-Za-z0-9+/=]+$/),
  NEXUS_KEK_PREVIOUS: csv,
  /** Browser OAuth client (ADR-0019). */
  BROWSER_CLIENT_ID: z.string().default('nexus-browser'),
  /**
   * Nexus Home issuer (the only place accounts live). When set, the browser exchanges its Home
   * token (resource nexus-one-sync) for a Sync session here, accounts are linked by the Home `sub`
   * and Sync accepts Home access tokens directly.
   */
  NEXUS_HOME_ISSUER: z.url().optional(),
  /** Home key set; defaults to <NEXUS_HOME_ISSUER>/.well-known/jwks.json. */
  NEXUS_HOME_JWKS_URL: z.url().optional(),
  /** Base of Home's `/api/dostep` endpoints; defaults to the issuer (set it to reach Home over loopback). */
  NEXUS_HOME_API_URL: z.url().optional(),
  /** Application key of Nexus One (`nxa_...`) for `/api/dostep/konta/{id}`. */
  NEXUS_HOME_APP_KEY: optionalSecret,
  /** File holding NEXUS_HOME_APP_KEY (a mounted secret); read at start when the variable is unset. */
  NEXUS_HOME_APP_KEY_FILE: z.string().min(1).optional(),
  /** Client ids of the browsers at Home (audiences of their ID tokens): desktop and Android. */
  NEXUS_HOME_CLIENT_IDS: z
    .string()
    .default('nexus-one-desktop,nexus-one-android')
    .transform((value) =>
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  /**
   * Secret Nexus Home sends in X-Nexus-One-Sekret when it asks Sync to delete the data of a
   * deleted Home account. Without it the internal deletion endpoint rejects every call.
   */
  NEXUS_ONE_SYNC_SEKRET: optionalSecret,
  /** File holding NEXUS_ONE_SYNC_SEKRET (a mounted secret); read at start when the variable is unset. */
  NEXUS_ONE_SYNC_SEKRET_FILE: z.string().min(1).optional(),
  /**
   * Secret Nexus Home sends in X-Nexus-Sekret with the account events (`POST /wewnetrzne/zdarzenia-konta`):
   * a separate secret of this application, not the one of the other internal calls. Without it the
   * endpoint rejects every call.
   */
  ZDARZENIA_KONTA_SEKRET: optionalSecret,
  /** File holding ZDARZENIA_KONTA_SEKRET (a mounted secret); read at start when the variable is unset. */
  ZDARZENIA_KONTA_SEKRET_FILE: z.string().min(1).optional(),
  /** Port of the separate Sync entry point (ADR-0012). */
  SYNC_PORT: z.coerce.number().int().min(1).max(65535).default(8081),
});

export type AccountConfig = z.infer<typeof accountEnvSchema>;
export const ACCOUNT_CONFIG = Symbol('ACCOUNT_CONFIG');

function readSecretFile(path: string, variable: string): string {
  const secret = readFileSync(path, 'utf8').trim();
  if (!secret) throw new Error(`${variable} points to an empty file`);
  return secret;
}

export function loadAccountConfig(
  env: Record<string, string | undefined> = process.env,
): AccountConfig {
  const config = loadConfig(accountEnvSchema, env);
  if (config.NEXUS_ONE_SYNC_SEKRET_FILE && !config.NEXUS_ONE_SYNC_SEKRET) {
    config.NEXUS_ONE_SYNC_SEKRET = readSecretFile(
      config.NEXUS_ONE_SYNC_SEKRET_FILE,
      'NEXUS_ONE_SYNC_SEKRET_FILE',
    );
  }
  if (config.ZDARZENIA_KONTA_SEKRET_FILE && !config.ZDARZENIA_KONTA_SEKRET) {
    config.ZDARZENIA_KONTA_SEKRET = readSecretFile(
      config.ZDARZENIA_KONTA_SEKRET_FILE,
      'ZDARZENIA_KONTA_SEKRET_FILE',
    );
  }
  if (config.NEXUS_HOME_APP_KEY_FILE && !config.NEXUS_HOME_APP_KEY) {
    config.NEXUS_HOME_APP_KEY = readSecretFile(
      config.NEXUS_HOME_APP_KEY_FILE,
      'NEXUS_HOME_APP_KEY_FILE',
    );
  }
  return config;
}

/**
 * The Account API asks Home about every session it refreshes, which needs the application key;
 * starting without it would only fail later, at the first refresh.
 */
export function requireHomeAppKey(config: AccountConfig): void {
  if (config.NEXUS_HOME_ISSUER && !config.NEXUS_HOME_APP_KEY)
    throw new Error('NEXUS_HOME_ISSUER requires NEXUS_HOME_APP_KEY or NEXUS_HOME_APP_KEY_FILE');
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
