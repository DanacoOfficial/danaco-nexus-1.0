// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-plan/src/plan.ts
// Responsibility:   Implements plan.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ListenerName, PlanEnvironment } from './environment.js';

/**
 * One operation of a `stalwart-cli apply` plan. Encoding follows the Stalwart 0.16 "object encoding"
 * rules: sets and lists are JSON objects, durations are milliseconds, sizes are bytes, and references
 * to objects created in the same plan are `#<local id>`.
 */
export type PlanOperation =
  | { '@type': 'update'; object: string; value: Record<string, unknown> }
  | {
      '@type': 'upsert' | 'reconcile';
      object: string;
      matchOn: string[];
      value: Record<string, Record<string, unknown>>;
    };

export interface StalwartExpression {
  else: string;
  match: Record<string, { if: string; then: string }>;
}

/** Resolves the value of a secret by the name of the environment variable declared in the plan environment. */
export type SecretResolver = (variableName: string) => string;

const DAY_MS = 86_400_000;

/**
 * Listener semantics are keyed by the listener name rather than by port, because development and
 * test stacks run on substitute ports next to a production server on the standard ones.
 */
const LISTENER_PROTOCOLS: Record<ListenerName, { protocol: string; useTls: boolean; tlsImplicit: boolean }> =
  {
    smtp: { protocol: 'smtp', useTls: true, tlsImplicit: false },
    submission: { protocol: 'smtp', useTls: true, tlsImplicit: false },
    submissions: { protocol: 'smtp', useTls: true, tlsImplicit: true },
    imap: { protocol: 'imap', useTls: true, tlsImplicit: false },
    imaps: { protocol: 'imap', useTls: true, tlsImplicit: true },
    pop3: { protocol: 'pop3', useTls: true, tlsImplicit: false },
    pop3s: { protocol: 'pop3', useTls: true, tlsImplicit: true },
    managesieve: { protocol: 'manageSieve', useTls: true, tlsImplicit: false },
    https: { protocol: 'http', useTls: true, tlsImplicit: true },
    http: { protocol: 'http', useTls: false, tlsImplicit: false },
  };

/** Events forwarded to the control plane for message trace, DMARC statistics and the security log. */
export const WEBHOOK_EVENTS = [
  'queue.message-queued',
  'queue.authenticated-message-queued',
  'queue.dsn-queued',
  'queue.quota-exceeded',
  'queue.rate-limit-exceeded',
  'delivery.delivered',
  'delivery.completed',
  'delivery.failed',
  'delivery.rcpt-to-rejected',
  'delivery.dsn-success',
  'delivery.dsn-temp-fail',
  'delivery.dsn-perm-fail',
  'delivery.double-bounce',
  'message-ingest.ham',
  'message-ingest.spam',
  'smtp.dkim-pass',
  'smtp.dkim-fail',
  'smtp.spf-from-pass',
  'smtp.spf-from-fail',
  'smtp.dmarc-pass',
  'smtp.dmarc-fail',
  'smtp.relay-not-allowed',
  'smtp.mailbox-does-not-exist',
  'smtp.rcpt-to-greylisted',
  'milter.action-reject',
  'milter.action-discard',
  // Antivirus outages: mail passes unscanned (D19), so each failure is recorded in the message trace.
  'milter.io-error',
  'milter.timeout',
  'milter.disconnected',
  'milter.unexpected-response',
  'milter.parse-error',
  'milter.frame-invalid',
  'milter.action-temp-fail',
  'auth.failed',
  'auth.too-many-attempts',
  'security.authentication-ban',
  'security.abuse-ban',
  'security.scan-ban',
] as const;

export function expression(
  elseValue: string,
  ...rules: [condition: string, value: string][]
): StalwartExpression {
  const match: StalwartExpression['match'] = {};
  rules.forEach(([condition, value], index) => {
    match[String(index)] = { if: condition, then: value };
  });
  return { else: elseValue, match };
}

/** Encodes a list of scalars as a Stalwart set (`{"value": true}`). */
export function set(values: readonly string[]): Record<string, true> {
  return Object.fromEntries(values.map((value) => [value, true]));
}

/** Encodes a list of objects as a Stalwart object list (`{"0": {...}}`). */
export function objectList<T>(values: readonly T[]): Record<string, T> {
  return Object.fromEntries(values.map((value, index) => [String(index), value]));
}

/** Stable local identifier of a domain inside the plan: dots and other separators become dashes. */
export function domainRef(domain: string): string {
  return `dom-${domain.replace(/[^a-z0-9]+/g, '-')}`;
}

function domainsOperation(env: PlanEnvironment): PlanOperation {
  const value: Record<string, Record<string, unknown>> = {};
  for (const domain of env.domains) {
    value[domainRef(domain.name)] = {
      name: domain.name,
      isEnabled: true,
      allowRelaying: false,
      catchAllAddress: null,
      reportAddressUri: domain.reportAddress ? `mailto:${domain.reportAddress}` : null,
      subAddressing: domain.subAddressing ? { '@type': 'Enabled' } : { '@type': 'Disabled' },
      dnsManagement: { '@type': 'Manual' },
      dkimManagement: { '@type': 'Manual' },
      certificateManagement: { '@type': 'Manual' },
      directoryId: domain.directory === 'oidc' ? '#dir-nexus-mail-tokens' : null,
    };
  }
  return { '@type': 'upsert', object: 'Domain', matchOn: ['name'], value };
}

function directoryOperation(env: PlanEnvironment): PlanOperation | null {
  if (env.oidc === null) return null;
  return {
    '@type': 'upsert',
    object: 'Directory',
    matchOn: ['description'],
    value: {
      'dir-nexus-mail-tokens': {
        '@type': 'Oidc',
        description: 'Nexus Mail tokens (Nexus Home accounts)',
        issuerUrl: env.oidc.issuerUrl,
        claimUsername: env.oidc.usernameClaim,
        claimName: 'name',
        claimGroups: null,
        requireAudience: env.oidc.audience,
        requireScopes: set(env.oidc.scopes),
        usernameDomain: null,
      },
    },
  };
}

function certificateOperation(env: PlanEnvironment): PlanOperation {
  return {
    '@type': 'upsert',
    object: 'Certificate',
    matchOn: ['certificate'],
    value: {
      'cert-main': {
        certificate: { '@type': 'File', filePath: env.certificate.certificatePath },
        privateKey: { '@type': 'File', filePath: env.certificate.privateKeyPath },
      },
    },
  };
}

function listenersOperation(env: PlanEnvironment): PlanOperation {
  const value: Record<string, Record<string, unknown>> = {};
  for (const [name, address] of Object.entries(env.listeners) as [ListenerName, string][]) {
    const protocol = LISTENER_PROTOCOLS[name];
    value[`listener-${name}`] = {
      name,
      protocol: protocol.protocol,
      bind: set([address]),
      useTls: protocol.useTls,
      tlsImplicit: protocol.tlsImplicit,
      overrideProxyTrustedNetworks: set(env.proxyTrustedNetworks),
    };
  }
  return { '@type': 'reconcile', object: 'NetworkListener', matchOn: ['name'], value };
}

function dkimOperation(env: PlanEnvironment): PlanOperation | null {
  if (env.dkim.length === 0) return null;
  const value: Record<string, Record<string, unknown>> = {};
  for (const key of env.dkim) {
    value[`dkim-${key.selector}-${domainRef(key.domain)}`] = {
      '@type': key.algorithm === 'rsa-sha256' ? 'Dkim1RsaSha256' : 'Dkim1Ed25519Sha256',
      selector: key.selector,
      domainId: `#${domainRef(key.domain)}`,
      stage: 'active',
      privateKey: { '@type': 'File', filePath: key.privateKeyPath },
    };
  }
  return { '@type': 'upsert', object: 'DkimSignature', matchOn: ['selector', 'domainId'], value };
}

function dnsResolverOperation(env: PlanEnvironment): PlanOperation {
  const common = {
    concurrency: 2,
    enableEdns: true,
    tcpOnError: true,
    timeout: 5000,
    attempts: 2,
    preserveIntermediates: true,
  };
  if (env.dnsResolver.type === 'system') {
    return { '@type': 'update', object: 'DnsResolver', value: { '@type': 'System', ...common } };
  }
  return {
    '@type': 'update',
    object: 'DnsResolver',
    value: { '@type': 'Custom', ...common, servers: objectList(env.dnsResolver.servers) },
  };
}

function routesOperation(env: PlanEnvironment): PlanOperation {
  const value: Record<string, Record<string, unknown>> = {
    'route-local': { '@type': 'Local', name: 'local' },
  };
  if (env.outbound.mode === 'mx') {
    value['route-mx'] = {
      '@type': 'Mx',
      name: 'mx',
      ipLookupStrategy: env.outbound.ipLookup,
      description: 'Delivery to the recipient domain MX hosts',
    };
  } else {
    value['route-relay'] = {
      '@type': 'Relay',
      name: 'relay',
      address: env.outbound.host,
      port: env.outbound.port,
      protocol: 'smtp',
      implicitTls: env.outbound.implicitTls,
      allowInvalidCerts: env.outbound.allowInvalidCerts,
      authUsername: null,
      authSecret: { '@type': 'None' },
      description: 'Every non-local recipient goes to a fixed relay host',
    };
  }
  return { '@type': 'upsert', object: 'MtaRoute', matchOn: ['name'], value };
}

/** Name of the TLS strategy for delivery to other mail servers (direct delivery only). */
const TLS_STRATEGY = 'nexus';

function outboundStrategyOperation(env: PlanEnvironment): PlanOperation {
  const remoteRoute = env.outbound.mode === 'mx' ? "'mx'" : "'relay'";
  return {
    '@type': 'update',
    object: 'MtaOutboundStrategy',
    value: {
      route: expression(remoteRoute, ['is_local_domain(rcpt_domain)', "'local'"]),
      // The relay of a test stack is a sink with a throw-away certificate; only direct delivery checks the peers.
      ...(env.outbound.mode === 'mx' ? { tls: expression(`'${TLS_STRATEGY}'`) } : {}),
    },
  };
}

/**
 * Checks of the receiving server on direct delivery (ADR-0083): STARTTLS when offered, DANE when the domain
 * publishes TLSA records (seen only through a DNSSEC-validating resolver), MTA-STS when it publishes a policy.
 * Each check is optional; "required" would refuse every domain that does not publish it.
 */
function tlsStrategyOperation(env: PlanEnvironment): PlanOperation | null {
  if (env.outbound.mode !== 'mx') return null;
  return {
    '@type': 'upsert',
    object: 'MtaTlsStrategy',
    matchOn: ['name'],
    value: {
      [`tls-${TLS_STRATEGY}`]: {
        name: TLS_STRATEGY,
        description: 'Nexus Mail: STARTTLS, DANE and MTA-STS of the recipient domain when it publishes them',
        startTls: 'optional',
        dane: 'optional',
        mtaSts: 'optional',
        allowInvalidCerts: false,
      },
    },
  };
}

/** Client address from the gateway's `X-Forwarded-For` for the web listeners (ADR-0081). */
function httpOperation(env: PlanEnvironment): PlanOperation | null {
  if (!env.forwardedHeaders) return null;
  return { '@type': 'update', object: 'Http', value: { useXForwarded: true } };
}

function emailOperation(env: PlanEnvironment): PlanOperation | null {
  if (!env.encryptionAtRest) return null;
  return { '@type': 'update', object: 'Email', value: { encryptAtRest: true } };
}

function stagesOperations(env: PlanEnvironment): PlanOperation[] {
  const inbound = "listener == 'smtp'";
  const authenticated = '!is_empty(authenticated_as)';
  return [
    {
      '@type': 'update',
      object: 'MtaStageAuth',
      value: {
        require: expression('true', [inbound, 'false']),
        mustMatchSender: expression('true'),
        saslMechanisms: expression(
          'false',
          [inbound, 'false'],
          ['is_tls', '[plain, login, oauthbearer, xoauth2]'],
        ),
      },
    },
    {
      '@type': 'update',
      object: 'MtaStageEhlo',
      value: { require: expression('true'), rejectNonFqdn: expression('false', [inbound, 'true']) },
    },
    {
      // Stalwart's defaults key sender authentication on port 25; keying it on the listener keeps SPF,
      // DMARC, ARC and reverse-DNS checks working when the MX listener runs on another port.
      '@type': 'update',
      object: 'SenderAuth',
      value: {
        spfEhloVerify: expression('disable', [inbound, 'relaxed']),
        spfFromVerify: expression('disable', [inbound, 'relaxed']),
        reverseIpVerify: expression('disable', [inbound, 'relaxed']),
        // Strict DMARC enforces the sender's p=reject during DATA; p=quarantine is scored by the spam filter.
        dmarcVerify: expression('disable', [inbound, 'strict']),
        arcVerify: expression('disable', [inbound, 'relaxed']),
        dkimVerify: expression('relaxed'),
        dkimStrict: true,
      },
    },
    {
      '@type': 'update',
      object: 'MtaStageRcpt',
      value: {
        maxRecipients: expression(String(env.limits.maxRecipients)),
        allowRelaying: expression(authenticated),
      },
    },
    {
      '@type': 'update',
      object: 'MtaStageData',
      value: {
        maxMessageSize: expression(String(env.limits.maxMessageSizeBytes)),
        addAuthResultsHeader: expression('false', [inbound, 'true']),
        addReceivedHeader: expression('false', [inbound, 'true']),
        addReceivedSpfHeader: expression('false', [inbound, 'true']),
        addReturnPathHeader: expression('false', [inbound, 'true']),
        addDateHeader: expression('true'),
        addMessageIdHeader: expression('true'),
        enableSpamFilter: expression('is_empty(authenticated_as)'),
      },
    },
    {
      '@type': 'update',
      object: 'MtaExtensions',
      value: {
        futureRelease: expression('false', [authenticated, `${env.limits.futureReleaseMaxDays}d`]),
        dsn: expression('false', [authenticated, 'true']),
        requireTls: expression('true'),
        vrfy: expression('false'),
        expn: expression('false'),
      },
    },
  ];
}

/**
 * No limit on sending or receiving per account (ADR-0101). Earlier plans set per-account
 * recipient throttles; the plan owns every inbound throttle, so reconciling with none removes those left on a
 * server that was provisioned before.
 */
function noInboundThrottlesOperation(): PlanOperation {
  return { '@type': 'reconcile', object: 'MtaInboundThrottle', matchOn: ['description'], value: {} };
}

function warmupOperation(env: PlanEnvironment): PlanOperation | null {
  const limit = env.limits.warmupMessagesPerDay;
  if (limit === null) return null;
  return {
    '@type': 'upsert',
    object: 'MtaOutboundThrottle',
    matchOn: ['description'],
    value: {
      'throttle-warmup-day': {
        description: `Nexus Mail: warm-up, ${limit} messages per day for the whole server`,
        enable: true,
        // No key: one bucket shared by all outgoing messages.
        key: {},
        match: { else: 'true' },
        rate: { count: limit, period: DAY_MS },
      },
    },
  };
}

function sieveOperation(env: PlanEnvironment): PlanOperation | null {
  if (env.sieve === null) return null;
  return {
    '@type': 'update',
    object: 'SieveUserInterpreter',
    value: { maxRedirects: env.sieve.maxRedirects, maxOutMessages: env.sieve.maxOutMessages },
  };
}

function milterOperation(env: PlanEnvironment): PlanOperation | null {
  if (env.antivirusMilter === null) return null;
  return {
    '@type': 'upsert',
    object: 'MtaMilter',
    matchOn: ['hostname', 'port'],
    value: {
      'milter-antivirus': {
        enable: expression('true'),
        hostname: env.antivirusMilter.host,
        port: env.antivirusMilter.port,
        stages: set(['data']),
        protocolVersion: 'v6',
        // Decision D19: a scanner outage lets mail through (fail-open); the failure events go to the trace.
        tempFailOnError: false,
        useTls: false,
        allowInvalidCerts: false,
        timeoutConnect: 30_000,
        timeoutCommand: 30_000,
        timeoutData: 120_000,
        maxResponseSize: 52_428_800,
      },
    },
  };
}

function webhookOperation(env: PlanEnvironment): PlanOperation | null {
  if (env.webhook === null) return null;
  return {
    '@type': 'upsert',
    object: 'WebHook',
    matchOn: ['url'],
    value: {
      'webhook-control-plane': {
        url: env.webhook.url,
        enable: true,
        events: set(WEBHOOK_EVENTS),
        eventsPolicy: 'include',
        level: 'info',
        lossy: false,
        throttle: 1000,
        timeout: 30_000,
        discardAfter: DAY_MS,
        allowInvalidCerts: false,
        httpAuth: { '@type': 'Unauthenticated' },
        httpHeaders: {},
        signatureKey: { '@type': 'EnvironmentVariable', variableName: env.webhook.signatureKeyVariable },
      },
    },
  };
}

function spamOperation(env: PlanEnvironment): PlanOperation {
  return {
    '@type': 'update',
    object: 'SpamSettings',
    value: {
      enable: true,
      greylistFor: env.spam.greylistMinutes > 0 ? env.spam.greylistMinutes * 60_000 : null,
      scoreSpam: env.spam.scoreSpam,
      scoreReject: env.spam.scoreReject,
      scoreDiscard: 0,
      trustContacts: true,
      trustReplies: true,
      spamFilterRulesUrl: env.spam.rulesUrl,
    },
  };
}

function accountsOperation(env: PlanEnvironment, secret: SecretResolver): PlanOperation | null {
  if (env.systemAccounts.length === 0) return null;
  const value: Record<string, Record<string, unknown>> = {};
  for (const account of env.systemAccounts) {
    const entry: Record<string, unknown> = {
      '@type': 'User',
      name: account.name,
      domainId: `#${domainRef(account.domain)}`,
      locale: 'pl-PL',
      roles: { '@type': account.role === 'admin' ? 'Admin' : 'User' },
    };
    // Without credentials a later apply needs no account secrets and keeps the API keys and app passwords.
    if (env.accountCredentials) {
      const credential: Record<string, unknown> = {
        '@type': 'Password',
        secret: account.passwordFile
          ? { '@plik': account.passwordFile }
          : secret(String(account.passwordVariable)),
      };
      if (account.role === 'admin') {
        // The administrator logs in only from the host itself; remote administration goes through the control plane.
        credential['allowedIps'] = set(['127.0.0.1/32', '::1/128']);
      }
      entry['credentials'] = objectList([credential]);
    }
    value[`account-${account.name}-${domainRef(account.domain)}`] = entry;
  }
  return { '@type': 'upsert', object: 'Account', matchOn: ['name', 'domainId'], value };
}

function systemSettingsOperation(env: PlanEnvironment): PlanOperation {
  return {
    '@type': 'update',
    object: 'SystemSettings',
    value: {
      defaultHostname: env.hostname,
      defaultDomainId: `#${domainRef(env.primaryDomain)}`,
      defaultCertificateId: '#cert-main',
      mailExchangers: objectList([{ hostname: env.hostname, priority: 10 }]),
      proxyTrustedNetworks: set(env.proxyTrustedNetworks),
    },
  };
}

function authenticationOperation(env: PlanEnvironment): PlanOperation | null {
  if (!env.oidc?.defaultDirectory) return null;
  return { '@type': 'update', object: 'Authentication', value: { directoryId: '#dir-nexus-mail-tokens' } };
}

function tracerOperation(env: PlanEnvironment): PlanOperation {
  return {
    '@type': 'reconcile',
    object: 'Tracer',
    matchOn: ['path'],
    value: {
      'tracer-log': {
        '@type': 'Log',
        enable: true,
        level: env.logLevel,
        path: env.logDirectory,
        prefix: 'stalwart.log',
        rotate: 'daily',
        ansi: false,
        multiline: false,
        lossy: false,
      },
    },
  };
}

/**
 * Builds the complete plan. Order matters: objects referenced with `#id` (directory, domains, certificate)
 * come before the objects that reference them.
 */
export function buildPlan(env: PlanEnvironment, secret: SecretResolver): PlanOperation[] {
  const operations: (PlanOperation | null)[] = [
    directoryOperation(env),
    domainsOperation(env),
    certificateOperation(env),
    listenersOperation(env),
    dkimOperation(env),
    dnsResolverOperation(env),
    routesOperation(env),
    tlsStrategyOperation(env),
    outboundStrategyOperation(env),
    httpOperation(env),
    emailOperation(env),
    ...stagesOperations(env),
    noInboundThrottlesOperation(),
    warmupOperation(env),
    sieveOperation(env),
    milterOperation(env),
    webhookOperation(env),
    spamOperation(env),
    accountsOperation(env, secret),
    systemSettingsOperation(env),
    authenticationOperation(env),
    tracerOperation(env),
  ];
  return operations.filter((operation): operation is PlanOperation => operation !== null);
}

export function renderPlan(env: PlanEnvironment, secret: SecretResolver): string {
  return buildPlan(env, secret)
    .map((operation) => JSON.stringify(operation))
    .join('\n')
    .concat('\n');
}

/** Resolves secrets from a process environment and fails loudly on a missing variable. */
export function environmentSecrets(source: NodeJS.ProcessEnv): SecretResolver {
  return (variableName) => {
    const value = source[variableName];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing secret environment variable ${variableName}`);
    }
    return value;
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
