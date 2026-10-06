import { withFileSecrets } from '@nexus-mail/bff';
import { z } from 'zod';

/** Server-side configuration of the administration portal BFF (ADR-0021, ADR-0025). */
export const AdminConfigSchema = z.object({
  /** Public origin of the portal, for example `https://admin.danaco-nexus.pl`. */
  PUBLIC_URL: z.url(),
  /** Issuer of Nexus Accounts, for example `https://accounts.danaco-nexus.pl/oidc`. */
  ACCOUNTS_ISSUER: z.url(),
  OIDC_CLIENT_ID: z.string().min(1).default('nexus-admin'),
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

/** The portal needs only its own resource; roles are decided by `admin-api`. */
export const RESOURCES = ['urn:nexus:admin'] as const;
export const SCOPE = 'openid email profile offline_access portal';
