import { readFileSync } from 'node:fs';
import { z } from 'zod';

const booleanFlag = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const csv = z.string().transform((value) =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0),
);

/**
 * Service configuration read from the environment and validated once at start-up; a missing or invalid
 * value stops the process with a list of every problem instead of failing on first use.
 */
export const ConfigSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(13001),
    HOST: z.string().default('127.0.0.1'),
    /** Public base URL of the service; the OIDC issuer is `${PUBLIC_URL}/oidc`. */
    PUBLIC_URL: z.url(),
    /** Account Center (self-service UI); e-mail links point to its pages. */
    ACCOUNT_CENTER_URL: z.url(),
    /** Networks of reverse proxies whose X-Forwarded-* headers are trusted. */
    TRUSTED_PROXIES: csv.default(['127.0.0.1', '::1']),
    DATABASE_URL: z.url(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(20),
    VALKEY_URL: z.url(),
    /** 32-byte key (base64) that encrypts TOTP secrets, signing keys and federation secrets at rest. */
    DATA_ENCRYPTION_KEY: z
      .string()
      .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes, base64 encoded'),
    /** Keys that sign cookies of the login interaction; the first signs, all verify (rotation). */
    COOKIE_KEYS: csv.refine(
      (keys) => keys.length > 0 && keys.every((key) => key.length >= 32),
      'at least one key of 32+ characters',
    ),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(300),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
    /** Audience of access tokens accepted by the mail server (Stalwart `requireAudience`). */
    MAIL_AUDIENCE: z.string().default('nexus-mail'),
    /** JSON file with the first-party OIDC clients (webmail, desktop, mobile, Account Center, admin, services). */
    OIDC_CLIENTS_FILE: z.string().min(1),
    /** Mail control plane; told about account deletions so mailboxes are removed with the account. */
    CONTROL_PLANE_URL: z.url(),
    SMTP_HOST: z.string(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535),
    SMTP_SECURE: booleanFlag.default(true),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_CA_FILE: z.string().optional(),
    MAIL_FROM: z.string().min(3),
    CAPTCHA_PROVIDER: z.enum(['turnstile', 'hcaptcha', 'none']).default('turnstile'),
    CAPTCHA_SECRET: z.string().optional(),
    WEBAUTHN_RP_ID: z.string(),
    WEBAUTHN_RP_NAME: z.string().default('Nexus'),
    WEBAUTHN_ORIGINS: csv,
    PASSWORD_MIN_LENGTH: z.coerce.number().int().min(8).max(128).default(12),
    LOGIN_MAX_FAILURES: z.coerce.number().int().min(3).max(50).default(10),
    LOGIN_LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    REGISTRATIONS_PER_IP_PER_DAY: z.coerce.number().int().min(1).max(1000).default(5),
    ACCOUNT_DELETION_GRACE_DAYS: z.coerce.number().int().min(0).max(90).default(14),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  })
  .superRefine((config, context) => {
    if (config.NODE_ENV === 'production') {
      if (config.CAPTCHA_PROVIDER === 'none') {
        context.addIssue({
          code: 'custom',
          path: ['CAPTCHA_PROVIDER'],
          message: 'captcha is mandatory in production',
        });
      }
      if (!config.PUBLIC_URL.startsWith('https://')) {
        context.addIssue({ code: 'custom', path: ['PUBLIC_URL'], message: 'must use https in production' });
      }
    }
    if (config.CAPTCHA_PROVIDER !== 'none' && !config.CAPTCHA_SECRET) {
      context.addIssue({
        code: 'custom',
        path: ['CAPTCHA_SECRET'],
        message: 'required by the captcha provider',
      });
    }
    if (config.SMTP_USER !== undefined && config.SMTP_PASSWORD === undefined) {
      context.addIssue({ code: 'custom', path: ['SMTP_PASSWORD'], message: 'required with SMTP_USER' });
    }
  });

export type AppConfig = z.output<typeof ConfigSchema>;

export class ConfigError extends Error {
  constructor(readonly issues: string[]) {
    super(`Invalid configuration:\n${issues.map((issue) => `  - ${issue}`).join('\n')}`);
    this.name = 'ConfigError';
  }
}

/** Settings whose value is itself a file path, not a secret held in a file. */
const PATH_SETTINGS = new Set(['OIDC_CLIENTS_FILE', 'SMTP_CA_FILE']);

/**
 * Container secrets: `NAME_FILE=/run/secrets/x` supplies `NAME` from that file (one trailing newline
 * removed) unless `NAME` is set directly. Keeps secrets out of `docker inspect` and process listings.
 */
export function withFileSecrets(
  environment: NodeJS.ProcessEnv,
  read: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): NodeJS.ProcessEnv {
  const resolved: NodeJS.ProcessEnv = { ...environment };
  for (const [key, path] of Object.entries(environment)) {
    const name = key.slice(0, -'_FILE'.length);
    if (!key.endsWith('_FILE') || PATH_SETTINGS.has(key) || !path || resolved[name] !== undefined) continue;
    resolved[name] = read(path).replace(/\r?\n$/, '');
  }
  return resolved;
}

export function loadConfig(environment: NodeJS.ProcessEnv): AppConfig {
  const parsed = ConfigSchema.safeParse(withFileSecrets(environment));
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
  }
  return parsed.data;
}

export const APP_CONFIG = Symbol('APP_CONFIG');

export function issuerUrl(config: Pick<AppConfig, 'PUBLIC_URL'>): string {
  return `${config.PUBLIC_URL.replace(/\/+$/, '')}/oidc`;
}
