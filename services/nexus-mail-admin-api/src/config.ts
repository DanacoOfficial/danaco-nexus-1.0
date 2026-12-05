// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { z } from 'zod';

/** Comma-separated list without empty entries. */
const list = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string().min(1)));

export const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(13004),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Issuer of Nexus Home (accounts); its key set verifies portal tokens. */
  HOME_ISSUER: z.url(),
  HOME_AUDIENCE: z.string().min(1).default('nexus-mail'),
  /** Nexus Home clients whose tokens open the portal: the portal's own. */
  HOME_CLIENTS: list.default(['nexus-mail-admin']),
  /** Application key of Nexus Mail at Nexus Home (`nxa_…`): who an account is. */
  HOME_APP_KEY: z.string().regex(/^nxa_[A-Za-z0-9_-]{20,}$/, 'must be a Nexus Home application key (nxa_…)'),
  /** Nexus Home accounts (`sub`) that become platform owners at their first sign-in (ADR-0025). */
  PLATFORM_OWNERS: list.default([]),
  /** Reverse proxies in front of the API (the gateway is one): the client address is counted from the end of `X-Forwarded-For`. */
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  CONTROL_PLANE_URL: z.url(),
  /** One of the control plane's `SERVICE_TOKENS`. */
  CONTROL_PLANE_TOKEN: z.string().min(32),
});

export type AppConfig = z.output<typeof configSchema>;

/**
 * Container secrets: `NAME_FILE=/run/secrets/x` supplies `NAME` from that file (one trailing newline
 * removed) unless `NAME` is set directly. Keeps secrets out of `docker inspect` and process listings.
 */
export function withFileSecrets(
  environment: Record<string, string | undefined>,
  read: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): Record<string, string | undefined> {
  const resolved = { ...environment };
  for (const [key, path] of Object.entries(environment)) {
    const name = key.slice(0, -'_FILE'.length);
    if (!key.endsWith('_FILE') || !path || resolved[name] !== undefined) continue;
    resolved[name] = read(path).replace(/\r?\n$/, '');
  }
  return resolved;
}

export function loadConfig(environment: Record<string, string | undefined>): AppConfig {
  return configSchema.parse(withFileSecrets(environment));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
