// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-plan/src/environment.ts
// Responsibility:   Implements environment.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { z } from 'zod';

const hostname = z
  .string()
  .min(1)
  .max(253)
  .regex(/^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/, 'lowercase DNS name');

const socketAddress = z
  .string()
  .regex(/^(\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:]+\]):\d{1,5}$/i, 'IPv4:port or [IPv6]:port');

const absolutePath = z.string().startsWith('/');

/** Name of a process environment variable that holds a secret; the plan never contains secret values. */
const secretVariable = z.string().regex(/^[A-Z][A-Z0-9_]*$/);

export const ListenerNames = [
  'smtp',
  'submission',
  'submissions',
  'imap',
  'imaps',
  'pop3',
  'pop3s',
  'managesieve',
  'https',
  'http',
] as const;
export type ListenerName = (typeof ListenerNames)[number];

const domainSchema = z.object({
  name: hostname,
  /** `oidc`: the domain's accounts sign in with mail tokens of the control plane (Nexus Home accounts). */
  directory: z.enum(['internal', 'oidc']).default('internal'),
  reportAddress: z.email().optional(),
  subAddressing: z.boolean().default(true),
});

const dkimKeySchema = z.object({
  domain: hostname,
  selector: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/),
  algorithm: z.enum(['rsa-sha256', 'ed25519-sha256']),
  privateKeyPath: absolutePath,
});

const systemAccountSchema = z
  .object({
    name: z.string().regex(/^[a-z0-9][a-z0-9._-]{0,63}$/),
    domain: hostname,
    role: z.enum(['user', 'admin']),
    passwordVariable: secretVariable.optional(),
    /** Host: the plan keeps `{"@plik": path}`, resolved by `deploy/poczta/plan.py`. */
    passwordFile: absolutePath.optional(),
  })
  .refine((account) => (account.passwordVariable === undefined) !== (account.passwordFile === undefined), {
    message: 'set exactly one of passwordVariable and passwordFile',
  });

export const PlanEnvironmentSchema = z.object({
  hostname,
  primaryDomain: hostname,
  domains: z.array(domainSchema).min(1),
  listeners: z.partialRecord(z.enum(ListenerNames), socketAddress),
  certificate: z.object({ certificatePath: absolutePath, privateKeyPath: absolutePath }),
  dkim: z.array(dkimKeySchema),
  dnsResolver: z.discriminatedUnion('type', [
    z.object({ type: z.literal('system') }),
    z.object({
      type: z.literal('custom'),
      servers: z
        .array(
          z.object({
            address: z.string().min(1),
            port: z.number().int().min(1).max(65535),
            protocol: z.enum(['udp', 'tcp', 'tls']),
          }),
        )
        .min(1),
    }),
  ]),
  /** `relay` sends every non-local message to a fixed host; development and test stacks relay to a sink. */
  outbound: z.discriminatedUnion('mode', [
    z.object({ mode: z.literal('mx'), ipLookup: z.enum(['v4Only', 'v6Only', 'v4ThenV6', 'v6ThenV4']) }),
    z.object({
      mode: z.literal('relay'),
      host: z.string().min(1),
      port: z.number().int().min(1).max(65535),
      implicitTls: z.boolean(),
      allowInvalidCerts: z.boolean(),
    }),
  ]),
  antivirusMilter: z.object({ host: z.string().min(1), port: z.number().int().min(1).max(65535) }).nullable(),
  webhook: z.object({ url: z.url(), signatureKeyVariable: secretVariable }).nullable(),
  oidc: z
    .object({
      issuerUrl: z.url(),
      audience: z.string().min(1),
      scopes: z.array(z.string().min(1)).min(1),
      usernameClaim: z.string().min(1),
      /** Default directory: bearer tokens are verified only there; the administrator's password then stops working. */
      defaultDirectory: z.boolean().default(false),
    })
    .nullable(),
  limits: z.object({
    maxMessageSizeBytes: z.number().int().positive(),
    maxRecipients: z.number().int().positive(),
    futureReleaseMaxDays: z.number().int().min(1).max(365),
    /** Whole-server daily cap during IP warm-up. */
    warmupMessagesPerDay: z.number().int().positive().nullable().default(null),
  }),
  /** Sieve limits per delivered message (forwarding loops). */
  sieve: z
    .object({
      maxRedirects: z.number().int().min(1).max(20),
      maxOutMessages: z.number().int().min(1).max(20),
    })
    .nullable()
    .default(null),
  spam: z.object({
    greylistMinutes: z.number().int().min(0),
    scoreSpam: z.number(),
    scoreReject: z.number(),
    /**
     * Rules feed of the Stalwart spam filter, pinned to a release so updates are deliberate; `null`
     * disables the feed (no rules are loaded into an empty server).
     */
    rulesUrl: z.url().nullable(),
  }),
  systemAccounts: z.array(systemAccountSchema),
  /**
   * Whether the plan sets the passwords of the system accounts. Once a mail-token directory is the default,
   * Stalwart treats every account as external and refuses their credentials, so later applies leave them
   * (and the API keys and app passwords stored with them) untouched.
   */
  accountCredentials: z.boolean().default(true),
  logDirectory: absolutePath,
  logLevel: z.enum(['error', 'warn', 'info', 'debug', 'trace']),
  /** Networks allowed to send PROXY protocol headers (reverse proxy in front of the listeners). */
  proxyTrustedNetworks: z.array(z.string()).default([]),
  /**
   * The web listeners are reached only through a gateway that writes the client address into `X-Forwarded-For`
   * (`Http.useXForwarded`). Without it the mail server sees every web client as the gateway, so blocks after
   * failed sign-ins and the allowed addresses of an account apply to the gateway. Never set it when the
   * listener can be reached directly from outside.
   */
  forwardedHeaders: z.boolean().default(false),
  /** Users may store a public key and have their mail encrypted at rest with it (`Email.encryptAtRest`, ADR-0082). */
  encryptionAtRest: z.boolean().default(false),
});

export type PlanEnvironment = z.infer<typeof PlanEnvironmentSchema>;
export type PlanEnvironmentInput = z.input<typeof PlanEnvironmentSchema>;

export class PlanEnvironmentError extends Error {
  constructor(readonly issues: string[]) {
    super(`Invalid Stalwart plan environment:\n${issues.join('\n')}`);
    this.name = 'PlanEnvironmentError';
  }
}

/** Validates an environment definition and checks cross-field references the schema cannot express. */
export function parsePlanEnvironment(input: unknown): PlanEnvironment {
  const parsed = PlanEnvironmentSchema.safeParse(input);
  if (!parsed.success) {
    throw new PlanEnvironmentError(
      parsed.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
    );
  }
  const env = parsed.data;
  const issues: string[] = [];
  const domainNames = new Set(env.domains.map((domain) => domain.name));
  if (domainNames.size !== env.domains.length) issues.push('domains: duplicate domain name');
  if (!domainNames.has(env.primaryDomain))
    issues.push(`primaryDomain: ${env.primaryDomain} is not in domains`);
  for (const key of env.dkim) {
    if (!domainNames.has(key.domain))
      issues.push(`dkim: ${key.selector} refers to unknown domain ${key.domain}`);
  }
  const selectors = new Set(env.dkim.map((key) => `${key.domain}/${key.selector}`));
  if (selectors.size !== env.dkim.length) issues.push('dkim: duplicate selector within a domain');
  for (const account of env.systemAccounts) {
    if (!domainNames.has(account.domain)) {
      issues.push(`systemAccounts: ${account.name} refers to unknown domain ${account.domain}`);
    }
  }
  if (env.domains.some((domain) => domain.directory === 'oidc') && env.oidc === null) {
    issues.push('oidc: required when any domain uses the oidc directory');
  }
  // No `https`: behind a gateway, web TLS ends there.
  for (const required of ['smtp', 'submissions', 'imaps', 'http'] as const) {
    if (!(required in env.listeners)) issues.push(`listeners: ${required} is required`);
  }
  if (issues.length > 0) throw new PlanEnvironmentError(issues);
  return env;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
