// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { z } from 'zod';

const secret = z.string().min(32, 'must be at least 32 characters');

/** An empty variable (compose passes unset ones as empty strings) means the setting is absent. */
const blankAsMissing = <Schema extends z.ZodType>(schema: Schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);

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

const fields = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(13002),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  STALWART_URL: z.url({ protocol: /^https?$/ }),
  /** API key of the mail server, given directly or as a file written by `stalwart-init` (read on first use). */
  STALWART_API_KEY: z.string().min(1).optional(),
  STALWART_API_KEY_PATH: z.string().min(1).optional(),
  /** Bearer tokens of the services allowed to call the control plane (admin API, operators, jobs). */
  SERVICE_TOKENS: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((token) => token.trim())
        .filter(Boolean),
    )
    .pipe(z.array(secret).min(1)),
  /**
   * Bearer tokens of the webmail for the mail tokens of booking pages (ADR-0076). They open that route only;
   * empty means booking pages cannot be answered.
   */
  BOOKING_SERVICE_TOKENS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((token) => token.trim())
        .filter(Boolean),
    )
    .pipe(z.array(secret)),
  /**
   * Bearer tokens of Nexus Home for the routes `/v1/service/accounts/{sub}/…` (ADR-0100): creating the personal
   * mailbox of a new account and deleting the data of a removed one. They open those routes only; empty means
   * Home cannot create mailboxes.
   */
  HOME_SERVICE_TOKENS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((token) => token.trim())
        .filter(Boolean),
    )
    .pipe(z.array(secret)),
  /**
   * Secrets of Nexus Home for its account events at `/internal/account-events`, sent in the header
   * `X-Nexus-Sekret` (ADR-0102): account deleted, data above the free plan. Empty means the route answers 401.
   */
  HOME_EVENT_SECRETS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((token) => token.trim())
        .filter(Boolean),
    )
    .pipe(z.array(secret)),
  /** Domain of the personal addresses of Nexus Home accounts: `<login>@<domain>` (ADR-0100). */
  PERSONAL_MAIL_DOMAIN: z
    .string()
    .min(3)
    .default('nexus.mail.pl')
    .transform((value) => value.trim().toLowerCase()),
  /**
   * Directory with `latest.json`, the manifest of the desktop release (ADR-0079). Without it the update route
   * answers 404 and the app switches update checks off.
   */
  DESKTOP_RELEASES_DIR: blankAsMissing(z.string().min(1).optional()),
  WEBHOOK_SECRET: secret,
  /** Issuer of Nexus Home (accounts, OIDC); people's `/v1/me` calls carry its access tokens. */
  HOME_ISSUER: z.url(),
  /** Audience of Nexus Home access tokens for Nexus Mail (scope `nexus.mail`). */
  HOME_AUDIENCE: z.string().min(1).default('nexus-mail'),
  /** Nexus Home clients of Nexus Mail whose tokens are accepted; tokens of other applications are not. */
  HOME_CLIENTS: z
    .string()
    .default('nexus-mail-web,nexus-mail-account-center,nexus-mail-admin,nexus-mail-mobile,nexus-mail-desktop')
    .transform((value) =>
      value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().min(1)).min(1)),
  /** Application key of Nexus Mail at Nexus Home (`nxa_…`), for `/api/access/accounts/{sub}`. */
  HOME_APP_KEY: z.string().regex(/^nxa_[A-Za-z0-9_-]{20,}$/, 'must be a Nexus Home application key (nxa_…)'),
  /**
   * Issuer of the mail-server tokens this service signs for Stalwart's OIDC directory; its discovery
   * document and keys are served under `/mail-tokens`, so the issuer must end with that path.
   */
  MAIL_TOKEN_ISSUER: z
    .url({ protocol: /^https?$/ })
    .refine((value) => new URL(value).pathname.replace(/\/+$/, '') === '/mail-tokens', {
      message: 'must end with /mail-tokens',
    })
    .transform((value) => value.replace(/\/+$/, '')),
  /** ES256 signing key of mail-server tokens (PKCS#8 PEM, P-256). */
  MAIL_TOKEN_SIGNING_KEY: z.string().includes('-----BEGIN PRIVATE KEY-----'),
  /** Previous signing key, still published in the key set for a rotation (PKCS#8 PEM). */
  MAIL_TOKEN_PREVIOUS_KEY: z.string().includes('-----BEGIN PRIVATE KEY-----').optional(),
  /** Audience and scope Stalwart's OIDC directory requires (`requireAudience`, `requireScopes`). */
  MAIL_TOKEN_AUDIENCE: z.string().min(1).default('nexus-mail'),
  MAIL_TOKEN_SCOPE: z.string().min(1).default('mail'),
  MAIL_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(900).default(300),
  /** Accounts checked against Nexus Home per run of the account sync job, and how often each one is. */
  ACCOUNT_SYNC_BATCH_SIZE: z.coerce.number().int().min(1).max(5000).default(200),
  ACCOUNT_SYNC_INTERVAL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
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
  /**
   * Reverse proxies in front of the service (the gateway is one): the client address is the entry of
   * `X-Forwarded-For` that many places from the end. 0 for callers that reach the service directly.
   */
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  /**
   * Certificate (PEM) of the mail host. With it the records of the platform's own domains include the DANE
   * record `_25._tcp.<host>` (TLSA 3 1 1, ADR-0083). Leave it empty while the zone is not signed with DNSSEC
   * or the certificate key changes at every renewal: a pinned key that no longer matches stops delivery.
   */
  DANE_CERTIFICATE_PATH: blankAsMissing(z.string().min(1).optional()),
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
  ADDRESS_GRACE_DAYS: z.coerce.number().int().min(0).default(365),
  TRACE_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(30),
  /** Messages destroyed per request by the organization mail retention job. */
  RETENTION_BATCH_SIZE: z.coerce.number().int().min(1).max(5000).default(500),
  /**
   * Days after which the mail server empties Trash and Junk Mail by itself (`DataRetention.expungeTrashAfter`).
   * The setting is global, so it is switched off while any mailbox is under legal hold (ADR-0037) and restored
   * to this value afterwards.
   */
  TRASH_EXPUNGE_DAYS: z.coerce.number().int().min(1).max(3650).default(30),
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
  /** Groups (distribution lists) one person may create, and members of each. */
  SELF_SERVICE_MAX_LISTS: z.coerce.number().int().min(0).max(100).default(5),
  SELF_SERVICE_MAX_LIST_MEMBERS: z.coerce.number().int().min(1).max(5000).default(100),
  /** Custom domains one person may add. */
  SELF_SERVICE_MAX_DOMAINS: z.coerce.number().int().min(0).max(100).default(3),
  /** Aliases a person may give each of their mailboxes. */
  SELF_SERVICE_MAX_ALIASES: z.coerce.number().int().min(0).max(50).default(10),
  /** MTA-STS mode of the policy served for hosted domains and published in their DNS records. */
  MTA_STS_MODE: z.enum(['testing', 'enforce']).default('testing'),
  /** Autoconfiguration and autodiscovery offer POP3S next to IMAPS (the host listens on 995). */
  OFFER_POP3: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  /** Aggregate-report mailboxes are read in batches of this many messages per mailbox and run. */
  REPORT_BATCH_SIZE: z.coerce.number().int().min(1).max(500).default(50),
  /** Largest report attachment (compressed) that is downloaded and parsed. */
  REPORT_MAX_ATTACHMENT_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(10 * 1024 ** 2),
  /** Report messages stay in their mailbox this long after they were read; parsed data has its own period. */
  REPORT_MAIL_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(30),
  REPORT_DATA_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(400),
  /** Largest single message of a mailbox export. */
  EXPORT_MAX_MESSAGE_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(64 * 1024 ** 2),
  CONNECTOR_KEK: blankAsMissing(z.string().optional())
    .transform((value) =>
      value
        ?.split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    )
    .refine(
      (keys) =>
        keys === undefined ||
        (keys.length > 0 && keys.every((key) => Buffer.from(key, 'base64').length === 32)),
      'must list 32-byte base64 keys',
    ),
  GOOGLE_OAUTH_CLIENT_ID: blankAsMissing(z.string().min(1).optional()),
  GOOGLE_OAUTH_CLIENT_SECRET: blankAsMissing(z.string().min(1).optional()),
  MICROSOFT_OAUTH_CLIENT_ID: blankAsMissing(z.string().min(1).optional()),
  MICROSOFT_OAUTH_CLIENT_SECRET: blankAsMissing(z.string().min(1).optional()),
  MICROSOFT_OAUTH_TENANT: z.string().min(1).default('common'),
  EXTERNAL_OAUTH_REDIRECT_URL: blankAsMissing(z.url({ protocol: /^https?$/ }).optional()),
  EXTERNAL_ACCOUNTS_MAX: z.coerce.number().int().min(0).max(50).default(10),
  /**
   * Push gateway (ADR-0074). Credentials are paths of secret files, read at start-up;
   * without them sending to that platform is off, which is logged at start-up and on registration.
   */
  PUSH_PUBLIC_URL: blankAsMissing(z.url({ protocol: /^https$/ }).optional()),
  /** Service account of the Firebase project (JSON with `project_id`, `client_email`, `private_key`), for FCM HTTP v1. */
  PUSH_FCM_SERVICE_ACCOUNT_PATH: blankAsMissing(z.string().min(1).optional()),
  /** Authentication key of Apple (`.p8`), its key identifier, the team and the bundle identifier (topic), for APNs. */
  PUSH_APNS_KEY_PATH: blankAsMissing(z.string().min(1).optional()),
  PUSH_APNS_KEY_ID: blankAsMissing(
    z
      .string()
      .regex(/^[A-Z0-9]{10}$/)
      .optional(),
  ),
  PUSH_APNS_TEAM_ID: blankAsMissing(
    z
      .string()
      .regex(/^[A-Z0-9]{10}$/)
      .optional(),
  ),
  PUSH_APNS_TOPIC: z.string().min(1).default('pl.danaco-core.nexus-mail'),
  PUSH_APNS_ENVIRONMENT: z.enum(['production', 'sandbox']).default('production'),
  /** Shortest time between two notifications to one device; changes in between are counted into the next one. */
  PUSH_MIN_INTERVAL_SECONDS: z.coerce.number().int().min(0).max(3600).default(10),
  /** Devices one person may register. */
  PUSH_MAX_DEVICES: z.coerce.number().int().min(1).max(100).default(10),
  /** TLS endpoints (`host:port`, implicit TLS) whose certificate validity monitoring reports. */
  MONITOR_CERTIFICATE_TARGETS: list(z.string().regex(/^[^:\s]+:\d{1,5}$/)),
});

// The mail-token issuer of this service must answer before the mail server starts (its OIDC directory
// reads the discovery document), so the API key the server's initialiser writes may come later.
export const configSchema = fields
  .refine(
    (config) => (config.STALWART_API_KEY === undefined) !== (config.STALWART_API_KEY_PATH === undefined),
    { message: 'set exactly one of STALWART_API_KEY and STALWART_API_KEY_PATH', path: ['STALWART_API_KEY'] },
  )
  // A secret without the identifier of its application means the identifier was forgotten: the provider would
  // silently stay off. The identifier alone is allowed (public client, or a secret that is not provided yet).
  .refine(
    (config) =>
      config.GOOGLE_OAUTH_CLIENT_SECRET === undefined || config.GOOGLE_OAUTH_CLIENT_ID !== undefined,
    {
      message: 'GOOGLE_OAUTH_CLIENT_SECRET needs GOOGLE_OAUTH_CLIENT_ID',
      path: ['GOOGLE_OAUTH_CLIENT_ID'],
    },
  )
  .refine(
    (config) =>
      config.MICROSOFT_OAUTH_CLIENT_SECRET === undefined || config.MICROSOFT_OAUTH_CLIENT_ID !== undefined,
    {
      message: 'MICROSOFT_OAUTH_CLIENT_SECRET needs MICROSOFT_OAUTH_CLIENT_ID',
      path: ['MICROSOFT_OAUTH_CLIENT_ID'],
    },
  );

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
