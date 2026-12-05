// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-plan/src/container.ts
// Responsibility:   Implements container.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type PlanEnvironment, type PlanEnvironmentInput, parsePlanEnvironment } from './environment.js';

/** Ports inside the Stalwart container; publishing them is the orchestrator's business. */
const CONTAINER_LISTENERS: PlanEnvironmentInput['listeners'] = {
  smtp: '0.0.0.0:25',
  submission: '0.0.0.0:587',
  submissions: '0.0.0.0:465',
  imap: '0.0.0.0:143',
  imaps: '0.0.0.0:993',
  pop3: '0.0.0.0:110',
  pop3s: '0.0.0.0:995',
  managesieve: '0.0.0.0:4190',
  https: '0.0.0.0:443',
  http: '0.0.0.0:8080',
};

const SPAM_RULES =
  'https://github.com/stalwartlabs/spam-filter/releases/download/v3.0.2/spam-filter-rules.json.gz';

function list(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

function optionalNumber(value: string | undefined): number | null {
  return value ? Number(value) : null;
}

function hostPort(name: string, value: string): { host: string; port: number } {
  const match = /^(.+):(\d{1,5})$/.exec(value);
  if (!match?.[1] || !match[2]) throw new Error(`${name} must be host:port`);
  return { host: match[1], port: Number(match[2]) };
}

/**
 * The plan environment of a containerised Stalwart (Compose), from variables listed in serwer/README.md.
 * Secrets are named, never included: `DANACO_NEXUS_1_ADMIN_PASSWORD`, `DANACO_NEXUS_1_SYSTEM_PASSWORD`, `DANACO_NEXUS_1_WEBHOOK_KEY`.
 */
export function containerEnvironment(variables: Record<string, string | undefined>): PlanEnvironment {
  const domains = list(variables['MAIL_DOMAINS']);
  const oidcDomains = new Set(list(variables['OIDC_DOMAINS']));
  const primary = domains[0] ?? '';
  const tls = (variables['TLS_DIR'] ?? '/etc/stalwart/tls').replace(/\/+$/, '');
  const dkim = (variables['DKIM_DIR'] ?? '/etc/stalwart/dkim').replace(/\/+$/, '');
  const suffix = variables['DKIM_SELECTOR_SUFFIX'] ?? '1';
  const milter = variables['CLAMAV_MILTER'] ? hostPort('CLAMAV_MILTER', variables['CLAMAV_MILTER']) : null;
  const relay = variables['OUTBOUND_RELAY'] ? hostPort('OUTBOUND_RELAY', variables['OUTBOUND_RELAY']) : null;
  const controlPlane = variables['CONTROL_PLANE_URL']?.replace(/\/+$/, '');
  const issuer = variables['MAIL_TOKEN_ISSUER'];
  const input: PlanEnvironmentInput = {
    hostname: (variables['MAIL_HOSTNAME'] ?? `mail.${primary}`).toLowerCase(),
    primaryDomain: primary,
    domains: domains.map((name) => ({
      name,
      directory: oidcDomains.has(name) ? 'oidc' : 'internal',
      reportAddress: `dmarc@${name}`,
    })),
    listeners: CONTAINER_LISTENERS,
    certificate: { certificatePath: `${tls}/mail.crt`, privateKeyPath: `${tls}/mail.key` },
    dkim: domains.flatMap((domain) => [
      {
        domain,
        selector: `r${suffix}`,
        algorithm: 'rsa-sha256' as const,
        privateKeyPath: `${dkim}/${domain}/rsa.key`,
      },
      {
        domain,
        selector: `e${suffix}`,
        algorithm: 'ed25519-sha256' as const,
        privateKeyPath: `${dkim}/${domain}/ed25519.key`,
      },
    ]),
    dnsResolver: { type: 'system' },
    outbound: relay
      ? { mode: 'relay', host: relay.host, port: relay.port, implicitTls: false, allowInvalidCerts: false }
      : { mode: 'mx', ipLookup: 'v4ThenV6' },
    antivirusMilter: milter,
    webhook: controlPlane
      ? { url: `${controlPlane}/internal/webhooks/stalwart`, signatureKeyVariable: 'DANACO_NEXUS_1_WEBHOOK_KEY' }
      : null,
    // Bearer tokens are verified only by the default directory, so it is the mail-token directory
    // unless `OIDC_DEFAULT_DIRECTORY=false`; the plan is applied through recovery mode either way.
    oidc: issuer
      ? {
          issuerUrl: issuer,
          audience: 'nexus-mail',
          scopes: ['mail'],
          usernameClaim: 'email',
          defaultDirectory: variables['OIDC_DEFAULT_DIRECTORY'] !== 'false',
        }
      : null,
    limits: {
      maxMessageSizeBytes: 52_428_800,
      maxRecipients: 100,
      futureReleaseMaxDays: 30,
      warmupMessagesPerDay: optionalNumber(variables['WARMUP_DAILY_LIMIT']),
    },
    sieve: {
      maxRedirects: Number(variables['SIEVE_MAX_REDIRECTS'] ?? 3),
      maxOutMessages: Number(variables['SIEVE_MAX_OUT_MESSAGES'] ?? 3),
    },
    spam: {
      greylistMinutes: Number(variables['SPAM_GREYLIST_MINUTES'] ?? 0),
      scoreSpam: 5,
      scoreReject: Number(variables['SPAM_REJECT_SCORE'] ?? 15),
      rulesUrl: SPAM_RULES,
    },
    systemAccounts: [
      { name: 'administrator', domain: primary, role: 'admin', passwordVariable: 'DANACO_NEXUS_1_ADMIN_PASSWORD' },
      // Sender of transactional mail of Nexus Mail services.
      { name: 'no-reply', domain: primary, role: 'user', passwordVariable: 'DANACO_NEXUS_1_SYSTEM_PASSWORD' },
      ...domains.flatMap((domain) =>
        ['postmaster', 'abuse', 'dmarc', 'tlsrpt'].map((name) => ({
          name,
          domain,
          role: 'user' as const,
          passwordVariable: 'DANACO_NEXUS_1_SYSTEM_PASSWORD',
        })),
      ),
    ],
    accountCredentials: variables['ACCOUNT_CREDENTIALS'] !== 'false',
    logDirectory: '/var/lib/stalwart/logs',
    logLevel: (variables['LOG_LEVEL'] ?? 'info') as PlanEnvironmentInput['logLevel'],
    proxyTrustedNetworks: list(variables['PROXY_TRUSTED_NETWORKS']),
    // On only where the web listener is reachable solely through the gateway (Compose: not published).
    forwardedHeaders: variables['TRUST_FORWARDED_HEADERS'] === 'true',
    encryptionAtRest: variables['ENCRYPTION_AT_REST'] !== 'false',
  };
  return parsePlanEnvironment(input);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
