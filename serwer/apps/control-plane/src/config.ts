import { readFileSync } from 'node:fs';
import { z } from 'zod';

const secret = z.string().min(32, 'must be at least 32 characters');

const list = (item: z.ZodType) =>
  z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    )
    .refine((entries) => entries.every((entry) => item.safeParse(entry).success), 'invalid list entry');

export const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(13002),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  STALWART_URL: z.url({ protocol: /^https?$/ }),
  STALWART_API_KEY: z.string().min(1),
  /** Bearer tokens of the services allowed to call the control plane (accounts, admin API). */
  SERVICE_TOKENS: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((token) => token.trim())
        .filter(Boolean),
    )
    .pipe(z.array(secret).min(1)),
  WEBHOOK_SECRET: secret,
  /** Issuer of Nexus Accounts; when set, its access tokens with the `mail:admin` scope are accepted. */
  ACCOUNTS_ISSUER: z.url().optional(),
  CONTROL_PLANE_AUDIENCE: z.string().min(1).default('nexus-mail-control'),
  /** Domains owned by the platform; mailboxes there are created by the Account Center. */
  SYSTEM_DOMAINS: z
    .string()
    .default('danaco-nexus.pl')
    .transform((value) =>
      value
        .split(',')
        .map((domain) => domain.trim().toLowerCase())
        .filter(Boolean),
    ),
  MAIL_HOST: z.string().min(3).default('mail.danaco-nexus.pl'),
  WEB_HOST: z.string().min(3).default('mail.danaco-nexus.pl'),
  MAIL_HOST_IPV4: list(z.ipv4()),
  MAIL_HOST_IPV6: list(z.ipv6()),
  /** Domain whose `dmarc@` and `tlsrpt@` mailboxes receive aggregate reports for every hosted domain. */
  REPORT_DOMAIN: z.string().min(3).default('danaco-nexus.pl'),
  /** Recursive resolver used to verify customer DNS records (`host:port`). */
  DNS_RESOLVER: z
    .string()
    .default('127.0.0.53:53')
    .transform((value, context) => {
      const match = /^(.+):(\d{1,5})$/.exec(value);
      if (!match?.[1] || !match[2]) {
        context.addIssue({ code: 'custom', message: 'expected host:port' });
        return z.NEVER;
      }
      return { host: match[1], port: Number(match[2]) };
    }),
  /** Server lookup list that applies the stricter new-account sending limit (see the Stalwart plan). */
  NEW_ACCOUNT_LIST: z
    .string()
    .regex(/^[a-z][a-z0-9-]*$/)
    .default('new-accounts'),
  PROBATION_DAYS: z.coerce.number().int().min(0).default(14),
  ADDRESS_GRACE_DAYS: z.coerce.number().int().min(0).default(365),
  DEFAULT_QUOTA_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 1024 ** 3),
  TRACE_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(30),
  /** Messages destroyed per request by the organization mail retention job. */
  RETENTION_BATCH_SIZE: z.coerce.number().int().min(1).max(5000).default(500),
  /** System domains in which people may create their own mailboxes (Account Center, ADR-0022). */
  SELF_SERVICE_DOMAINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean),
    ),
  /** Mailboxes one person may create themselves. */
  SELF_SERVICE_MAX_MAILBOXES: z.coerce.number().int().min(0).max(100).default(3),
  /** Lower limit for accounts younger than NEW_ACCOUNT_DAYS, which spam campaigns register in bulk. */
  NEW_ACCOUNT_MAX_MAILBOXES: z.coerce.number().int().min(0).max(100).default(1),
  NEW_ACCOUNT_DAYS: z.coerce.number().int().min(0).max(365).default(7),
  /** Groups (distribution lists) one person may create, and members of each. */
  SELF_SERVICE_MAX_LISTS: z.coerce.number().int().min(0).max(100).default(5),
  SELF_SERVICE_MAX_LIST_MEMBERS: z.coerce.number().int().min(1).max(5000).default(100),
  /** Custom domains one person may add. */
  SELF_SERVICE_MAX_DOMAINS: z.coerce.number().int().min(0).max(100).default(3),
  /** Aliases a person may give each of their mailboxes. */
  SELF_SERVICE_MAX_ALIASES: z.coerce.number().int().min(0).max(50).default(10),
});

export type AppConfig = z.infer<typeof configSchema>;

export class ConfigError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(`Invalid configuration:\n${issues.map((issue) => `  - ${issue}`).join('\n')}`);
    this.name = 'ConfigError';
  }
}

/**
 * Container secrets: `NAME_FILE=/run/secrets/x` supplies `NAME` from that file (one trailing newline
 * removed) unless `NAME` is set directly. Keeps secrets out of `docker inspect` and process listings.
 */
export function withFileSecrets(
  env: Record<string, string | undefined>,
  read: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): Record<string, string | undefined> {
  const resolved = { ...env };
  for (const [key, path] of Object.entries(env)) {
    const name = key.slice(0, -'_FILE'.length);
    if (!key.endsWith('_FILE') || !path || resolved[name] !== undefined) continue;
    resolved[name] = read(path).replace(/\r?\n$/, '');
  }
  return resolved;
}

/** Validates the environment once at start-up; the process must not run with partial configuration. */
export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  const result = configSchema.safeParse(withFileSecrets(env));
  if (!result.success) {
    throw new ConfigError(result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`));
  }
  return result.data;
}

export const APP_CONFIG = Symbol('APP_CONFIG');
