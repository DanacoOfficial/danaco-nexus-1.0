import { withFileSecrets } from '@nexus-mail/bff';
import { z } from 'zod';

/** Server-side configuration of the Account Center BFF (ADR-0021, ADR-0022), validated once per process. */
export const CenterConfigSchema = z.object({
  /** Public origin of Account Center, for example `https://konto.danaco-nexus.pl`. */
  PUBLIC_URL: z.url(),
  /** Issuer of Nexus Accounts, for example `https://accounts.danaco-nexus.pl/oidc`. */
  ACCOUNTS_ISSUER: z.url(),
  OIDC_CLIENT_ID: z.string().min(1).default('nexus-account-center'),
  /** Service client of Account Center (client credentials, `accounts:admin`) and its secret. */
  SERVICE_CLIENT_ID: z.string().min(1).default('nexus-account-center-service'),
  SERVICE_CLIENT_SECRET: z.string().min(32),
  /** Base URL of Nexus Accounts (admin API) and of the mail control plane. */
  ACCOUNTS_URL: z.url(),
  CONTROL_PLANE_URL: z.url(),
  /** Webmail the person continues to once the mailbox exists. */
  WEBMAIL_URL: z.url(),
  /** Domains offered on the sign-up form, in order; they must be self-service on the control plane. */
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

/** Resources requested at sign-in: the control plane first (mailboxes), then the account API. */
export const RESOURCES = ['urn:nexus:control-plane', 'urn:nexus:accounts'] as const;
export const SCOPE = 'openid email profile offline_access mailboxes account';
