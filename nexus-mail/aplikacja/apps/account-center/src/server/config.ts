import { withFileSecrets } from '@nexus-mail/bff';
import { z } from 'zod';

/** Server-side configuration of the Account Center BFF (ADR-0021, ADR-0022), validated once per process. */
export const CenterConfigSchema = z.object({
  /** Public origin of Account Center, for example `https://poczta.danaco-nexus.pl/ustawienia` (with the base path). */
  PUBLIC_URL: z.url(),
  /** Issuer of Nexus Home (accounts), for example `https://danaco-nexus.pl`. */
  HOME_ISSUER: z.url(),
  OIDC_CLIENT_ID: z.string().min(1).default('nexus-mail-account-center'),
  /** Account settings of Nexus Home (password, second factor, devices). */
  HOME_ACCOUNT_URL: z.url(),
  /** Base URL of the mail control plane. */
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
  /**
   * Public site key of the captcha widget (Cloudflare Turnstile). Without it the widget is off and the
   * pages send no captcha token; the secret key belongs to the control plane, which verifies the token.
   */
  CAPTCHA_SITE_KEY: z.string().min(1).optional(),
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
