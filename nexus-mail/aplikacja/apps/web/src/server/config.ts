import { withFileSecrets } from '@nexus-mail/bff';
import { z } from 'zod';

/** Server-side configuration of the webmail BFF (ADR-0021), validated once per process. */
export const WebConfigSchema = z.object({
  /** Public origin of the webmail, for example `https://mail.danaco-nexus.pl`. */
  PUBLIC_URL: z.url(),
  /** Issuer of Nexus Accounts, for example `https://accounts.danaco-nexus.pl/oidc`. */
  ACCOUNTS_ISSUER: z.url(),
  OIDC_CLIENT_ID: z.string().min(1).default('nexus-webmail'),
  /** Base URL of Stalwart's HTTP listener reachable from the server (JMAP). */
  JMAP_URL: z.url(),
  VALKEY_URL: z.url(),
  /** 32-byte key (base64) encrypting sessions at rest in Valkey. */
  SESSION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes, base64 encoded'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  /** Base URL of the assistant service (ADR-0024); without it the webmail offers no assistant. */
  ASSISTANT_URL: z.url().optional(),
});

export type WebConfig = z.output<typeof WebConfigSchema>;

let cached: WebConfig | null = null;

export function webConfig(environment: NodeJS.ProcessEnv = process.env): WebConfig {
  cached ??= WebConfigSchema.parse(withFileSecrets(environment));
  return cached;
}

/** Resource indicators requested at sign-in (RFC 8707): mail for JMAP, accounts for settings. */
export const RESOURCES = { mail: 'urn:nexus:mail', accounts: 'urn:nexus:accounts' } as const;
export type Resource = (typeof RESOURCES)[keyof typeof RESOURCES];
