// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { withFileSecrets } from '@nexus-mail/bff';
import { z } from 'zod';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function isLoopback(url: string): boolean {
  const host = new URL(url).hostname;
  return LOOPBACK_HOSTS.has(host) || host.endsWith('.localhost');
}

/** Webmail BFF configuration (ADR-0021); the variables are described in README.md beside this file. */
export const WebConfigSchema = z
  .object({
    PUBLIC_URL: z.url(),
    HOME_ISSUER: z.url(),
    OIDC_CLIENT_ID: z.string().min(1).default('nexus-mail-web'),
    CONTROL_PLANE_URL: z.url(),
    ACCOUNT_CENTER_URL: z.url(),
    JMAP_URL: z.url(),
    VALKEY_URL: z.url(),
    SESSION_KEY: z
      .string()
      .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes, base64 encoded'),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
    ASSISTANT_URL: z.url().optional(),
    MAIL_PUBLIC_HOST: z.string().min(3).optional(),
    BOOKING_SERVICE_TOKEN: z.string().min(16).optional(),
    REQUEST_LIMITS: z.enum(['on', 'off']).default('on'),
  })
  .refine((config) => config.REQUEST_LIMITS === 'on' || isLoopback(config.PUBLIC_URL), {
    message: 'REQUEST_LIMITS=off is allowed only for a loopback PUBLIC_URL',
    path: ['REQUEST_LIMITS'],
  });

export type WebConfig = z.output<typeof WebConfigSchema>;

let cached: WebConfig | null = null;

export function webConfig(environment: NodeJS.ProcessEnv = process.env): WebConfig {
  cached ??= WebConfigSchema.parse(withFileSecrets(environment));
  return cached;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
