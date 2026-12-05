// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { z } from 'zod';

export const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(13003),
  HOME_ISSUER: z.url(),
  HOME_AUDIENCE: z.string().min(1).default('nexus-mail'),
  HOME_CLIENTS: z
    .string()
    .default('nexus-mail-web,nexus-mail-mobile,nexus-mail-desktop')
    .transform((value) =>
      value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().min(1)).min(1)),
  DANACO_NEXUS_1_API_URL: z.url(),
  DANACO_NEXUS_1_ASSISTANT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(600_000).default(120_000),
  RATE_LIMIT_BURST: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(20),
  /** Upper bound of third-party text per request, in characters (the Nexus API takes 60 000). */
  MAX_INPUT_CHARS: z.coerce.number().int().min(1000).max(58_000).default(55_000),
});

export type AppConfig = z.output<typeof configSchema>;

/**
 * Container secrets: `NAME_FILE=/run/secrets/x` supplies `NAME` from that file (one trailing newline
 * removed) unless `NAME` is set directly.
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
