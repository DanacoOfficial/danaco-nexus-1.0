// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/server/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { withFileSecrets } from '@nexus-mail/bff';
import { z } from 'zod';

/** Server-side configuration of the Account Center BFF (ADR-0021, ADR-0022), validated once per process. */
export const CenterConfigSchema = z.object({
  /** Public origin of Account Center, for example `https://poczta.danaco-nexus.pl/ustawienia` (with the base path). */
  PUBLIC_URL: z.url(),
  /** Issuer of Nexus Home (accounts), for example `https://danaco-nexus.pl`. */
  HOME_ISSUER: z.url(),
  OIDC_CLIENT_ID: z.string().min(1).default('nexus-mail-account-center'),
  /** Account settings of Nexus Home (password, second factor, devices); the registration page is on the same host. */
  HOME_ACCOUNT_URL: z.url(),
  /** Base URL of the mail control plane. */
  CONTROL_PLANE_URL: z.url(),
  /** Webmail that the link "Go to mail" opens. */
  WEBMAIL_URL: z.url(),
  /** Domains of the platform offered when a group is created, in order; they must be self-service on the control plane. */
  MAIL_DOMAINS: z
    .string()
    .min(3)
    .transform((value) =>
      value
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean),
    ),
  VALKEY_URL: z.url(),
  /** 32-byte key (base64) encrypting sessions at rest in Valkey. */
  SESSION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes, base64 encoded'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
});

export type CenterConfig = z.output<typeof CenterConfigSchema>;

let cached: CenterConfig | null = null;

export function centerConfig(environment: NodeJS.ProcessEnv = process.env): CenterConfig {
  cached ??= CenterConfigSchema.parse(withFileSecrets(environment));
  return cached;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
