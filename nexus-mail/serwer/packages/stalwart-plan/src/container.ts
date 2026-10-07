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

function hostPort(name: string, value: string): { host: string; port: number } {
  const match = /^(.+):(\d{1,5})$/.exec(value);
  if (!match?.[1] || !match[2]) throw new Error(`${name} must be host:port`);
  return { host: match[1], port: Number(match[2]) };
}

/**
 * The plan environment of a containerised Stalwart (Compose, Helm), from variables:
 *
 * - `MAIL_HOSTNAME`, `MAIL_DOMAINS` (first is primary), `OIDC_DOMAINS` (subset signing in with mail tokens),
 * - `MAIL_TOKEN_ISSUER` (control plane, required with `OIDC_DOMAINS`), `CONTROL_PLANE_URL` (message trace webhook),
 * - `CLAMAV_MILTER` and `OUTBOUND_RELAY` as `host:port` (direct MX delivery without a relay),
 * - `TLS_DIR` and `DKIM_DIR` (`<domain>/rsa.key`, `<domain>/ed25519.key`), `DKIM_SELECTOR_SUFFIX`,
 * - `SPAM_REJECT_SCORE`, `LOG_LEVEL`, `PROXY_TRUSTED_NETWORKS`,
 * - `OIDC_DEFAULT_DIRECTORY` and `ACCOUNT_CREDENTIALS` (`false`: leave the system accounts' credentials).
 *
 * Secrets are named, never included: `NEXUS_ADMIN_PASSWORD`, `NEXUS_SYSTEM_PASSWORD`, `NEXUS_WEBHOOK_KEY`.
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
      ? { url: `${controlPlane}/internal/webhooks/stalwart`, signatureKeyVariable: 'NEXUS_WEBHOOK_KEY' }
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
      outbound: { perHour: 100, perDay: 400, newAccountPerDay: 30, newAccountList: 'new-accounts' },
    },
    spam: {
      greylistMinutes: 0,
      scoreSpam: 5,
      scoreReject: Number(variables['SPAM_REJECT_SCORE'] ?? 15),
      rulesUrl: SPAM_RULES,
    },
    systemAccounts: [
      { name: 'administrator', domain: primary, role: 'admin', passwordVariable: 'NEXUS_ADMIN_PASSWORD' },
      // Sender of transactional mail of Nexus Mail services.
      { name: 'no-reply', domain: primary, role: 'user', passwordVariable: 'NEXUS_SYSTEM_PASSWORD' },
      ...domains.flatMap((domain) =>
        ['postmaster', 'abuse', 'dmarc', 'tlsrpt'].map((name) => ({
          name,
          domain,
          role: 'user' as const,
          passwordVariable: 'NEXUS_SYSTEM_PASSWORD',
        })),
      ),
    ],
    accountCredentials: variables['ACCOUNT_CREDENTIALS'] !== 'false',
    logDirectory: '/var/lib/stalwart/logs',
    logLevel: (variables['LOG_LEVEL'] ?? 'info') as PlanEnvironmentInput['logLevel'],
    proxyTrustedNetworks: list(variables['PROXY_TRUSTED_NETWORKS']),
  };
  return parsePlanEnvironment(input);
}
