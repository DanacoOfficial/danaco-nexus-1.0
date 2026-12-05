// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/server/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { withFileSecrets } from '@nexus-mail/bff';
import { z } from 'zod';

/** Server-side configuration of the administration portal BFF (ADR-0021, ADR-0025). */
export const AdminConfigSchema = z.object({
  /** Public origin of the portal, for example `https://admin.danaco-nexus.pl`. */
  PUBLIC_URL: z.url(),
  /** Issuer of Nexus Home (accounts), for example `https://danaco-nexus.pl`. */
  HOME_ISSUER: z.url(),
  HOME_ACCOUNT_URL: z.url().optional(),
  OIDC_CLIENT_ID: z.string().min(1).default('nexus-mail-admin'),
  /** Base URL of `admin-api` (nexus-mail-admin). */
  ADMIN_API_URL: z.url(),
  VALKEY_URL: z.url(),
  /** 32-byte key (base64) encrypting sessions at rest in Valkey. */
  SESSION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes, base64 encoded'),
  /** Administrator sessions are short: a day by default. */
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(7).default(1),
});

export type AdminConfig = z.output<typeof AdminConfigSchema>;

let cached: AdminConfig | null = null;

export function adminConfig(environment: NodeJS.ProcessEnv = process.env): AdminConfig {
  cached ??= AdminConfigSchema.parse(withFileSecrets(environment));
  return cached;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
