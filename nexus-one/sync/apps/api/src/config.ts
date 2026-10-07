import { base64Key, baseEnv, loadConfig } from '@nexus/service-kit';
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
  /** Origin of the web portal (sign-in pages, e-mail links). */
  PORTAL_ORIGIN: z.url(),
  /** Current key-encryption key "<id>:<base64>" and previous ones for rotation (ADR-0015). */
  NEXUS_KEK: z.string().regex(/^[\w.-]+:[A-Za-z0-9+/=]+$/),
  NEXUS_KEK_PREVIOUS: csv,
  /** HMAC key for CSRF tokens bound to the refresh-token session. */
  CSRF_SECRET: base64Key,
  SMTP_URL: z.url({ protocol: /^smtps?$/ }),
  MAIL_FROM: z.string().min(3),
  WEBAUTHN_RP_ID: z.string().min(1),
  WEBAUTHN_RP_NAME: z.string().default('Nexus One'),
  WEBAUTHN_ORIGINS: csv,
  /** Nexus Cloud internal endpoint used for avatar storage and account deletion. */
  CLOUD_INTERNAL_URL: z.url(),
  /** Public Nexus Cloud origin serving avatars. */
  CLOUD_PUBLIC_URL: z.url().default('https://cloud.nexus-one.app'),
  /** Assistant internal endpoint notified when an account is deleted. */
  ASSISTANT_INTERNAL_URL: z.url().default('http://assistant-api:8080'),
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
  OIDC_GOOGLE_CLIENT_ID: optionalSecret,
  OIDC_GOOGLE_CLIENT_SECRET: optionalSecret,
  OIDC_MICROSOFT_CLIENT_ID: optionalSecret,
  OIDC_MICROSOFT_CLIENT_SECRET: optionalSecret,
  OIDC_APPLE_CLIENT_ID: optionalSecret,
  OIDC_APPLE_CLIENT_SECRET: optionalSecret,
  OIDC_GOOGLE_ISSUER: z.url().default('https://accounts.google.com'),
  OIDC_MICROSOFT_ISSUER: z.url().default('https://login.microsoftonline.com/consumers/v2.0'),
  OIDC_APPLE_ISSUER: z.url().default('https://appleid.apple.com'),
  GITHUB_OAUTH_BASE: z.url().default('https://github.com'),
  GITHUB_API_BASE: z.url().default('https://api.github.com'),
  OAUTH_GITHUB_CLIENT_ID: optionalSecret,
  OAUTH_GITHUB_CLIENT_SECRET: optionalSecret,
  PAYMENT_PROVIDER: z.enum(['none', 'stripe']).default('none'),
  STRIPE_API_KEY: optionalSecret,
  STRIPE_WEBHOOK_SECRET: optionalSecret,
  STRIPE_API_BASE: z.url().default('https://api.stripe.com'),
  STRIPE_PRICE_PLUS: optionalSecret,
  STRIPE_PRICE_PRO: optionalSecret,
  STRIPE_PRICE_BUSINESS: optionalSecret,
  /**
   * Secret Nexus Home sends in X-Nexus-One-Sekret when it asks Sync to delete the data of a
   * deleted Home account. Without it the internal deletion endpoint rejects every call.
   */
  NEXUS_ONE_SYNC_SEKRET: optionalSecret,
  /** File holding NEXUS_ONE_SYNC_SEKRET (a mounted secret); read at start when the variable is unset. */
  NEXUS_ONE_SYNC_SEKRET_FILE: z.string().min(1).optional(),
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
  if (
    config.PAYMENT_PROVIDER === 'stripe' &&
    !(config.STRIPE_API_KEY && config.STRIPE_WEBHOOK_SECRET)
  ) {
    throw new Error('PAYMENT_PROVIDER=stripe requires STRIPE_API_KEY and STRIPE_WEBHOOK_SECRET');
  }
  if (config.NEXUS_ONE_SYNC_SEKRET_FILE && !config.NEXUS_ONE_SYNC_SEKRET) {
    config.NEXUS_ONE_SYNC_SEKRET = readSecretFile(
      config.NEXUS_ONE_SYNC_SEKRET_FILE,
      'NEXUS_ONE_SYNC_SEKRET_FILE',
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
