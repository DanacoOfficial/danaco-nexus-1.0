// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-plan/src/plan.test.ts
// Responsibility:   Implements plan.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { run } from './cli.js';
import { parsePlanEnvironment, PlanEnvironmentError, type PlanEnvironmentInput } from './environment.js';
import {
  buildPlan,
  domainRef,
  environmentSecrets,
  expression,
  objectList,
  renderPlan,
  set,
  WEBHOOK_EVENTS,
} from './plan.js';

function baseEnvironment(): PlanEnvironmentInput {
  return {
    hostname: 'mail.nexus-mail.test',
    primaryDomain: 'nexus-mail.test',
    domains: [
      { name: 'nexus-mail.test', directory: 'oidc', reportAddress: 'dmarc@nexus-mail.test' },
      { name: 'partner.test' },
    ],
    listeners: {
      smtp: '127.0.0.1:12525',
      submission: '127.0.0.1:12587',
      submissions: '127.0.0.1:12465',
      imaps: '127.0.0.1:12993',
      pop3s: '127.0.0.1:12995',
      managesieve: '127.0.0.1:14190',
      https: '127.0.0.1:12443',
      http: '127.0.0.1:12080',
    },
    certificate: { certificatePath: '/run/tls/mail.crt', privateKeyPath: '/run/tls/mail.key' },
    dkim: [
      {
        domain: 'nexus-mail.test',
        selector: 'r202609',
        algorithm: 'rsa-sha256',
        privateKeyPath: '/run/dkim/r.key',
      },
      {
        domain: 'nexus-mail.test',
        selector: 'e202609',
        algorithm: 'ed25519-sha256',
        privateKeyPath: '/run/dkim/e.key',
      },
    ],
    dnsResolver: { type: 'custom', servers: [{ address: '127.0.0.1', port: 15353, protocol: 'udp' }] },
    outbound: { mode: 'relay', host: '127.0.0.1', port: 11025, implicitTls: false, allowInvalidCerts: true },
    antivirusMilter: { host: '127.0.0.1', port: 13357 },
    webhook: {
      url: 'http://127.0.0.1:13002/internal/webhooks/stalwart',
      signatureKeyVariable: 'WEBHOOK_KEY',
    },
    oidc: {
      issuerUrl: 'http://127.0.0.1:13002/mail-tokens',
      audience: 'nexus-mail',
      scopes: ['mail'],
      usernameClaim: 'email',
    },
    limits: {
      maxMessageSizeBytes: 52_428_800,
      maxRecipients: 100,
      futureReleaseMaxDays: 30,
    },
    spam: { greylistMinutes: 0, scoreSpam: 5, scoreReject: 15, rulesUrl: null },
    systemAccounts: [
      { name: 'administrator', domain: 'nexus-mail.test', role: 'admin', passwordVariable: 'ADMIN_PASSWORD' },
      {
        name: 'postmaster',
        domain: 'nexus-mail.test',
        role: 'user',
        passwordVariable: 'POSTMASTER_PASSWORD',
      },
    ],
    logDirectory: '/run/logs',
    logLevel: 'info',
  };
}

const secrets = environmentSecrets({ ADMIN_PASSWORD: 'admin-secret', POSTMASTER_PASSWORD: 'pm-secret' });

function find(object: string, env = parsePlanEnvironment(baseEnvironment())) {
  const operation = buildPlan(env, secrets).find((candidate) => candidate.object === object);
  if (!operation) throw new Error(`no ${object} operation`);
  return operation;
}

describe('encoding helpers', () => {
  it('encodes expressions, sets and object lists the way Stalwart expects', () => {
    expect(expression('false', ['a', 'b'], ['c', 'd'])).toEqual({
      else: 'false',
      match: { '0': { if: 'a', then: 'b' }, '1': { if: 'c', then: 'd' } },
    });
    expect(set(['x', 'y'])).toEqual({ x: true, y: true });
    expect(objectList([{ a: 1 }, { a: 2 }])).toEqual({ '0': { a: 1 }, '1': { a: 2 } });
    expect(domainRef('mail.nexus-mail.test')).toBe('dom-mail-nexus-mail-test');
  });
});

describe('parsePlanEnvironment', () => {
  it('accepts a complete environment and applies defaults', () => {
    const env = parsePlanEnvironment(baseEnvironment());
    expect(env.domains[1]).toMatchObject({ directory: 'internal', subAddressing: true });
    expect(env.proxyTrustedNetworks).toEqual([]);
  });

  it('reports schema violations with their paths', () => {
    const input = { ...baseEnvironment(), hostname: 'Not A Host' };
    expect(() => parsePlanEnvironment(input)).toThrow(/hostname/);
  });

  it('does not require the https listener', () => {
    const input = baseEnvironment();
    delete input.listeners.https;
    expect(() => parsePlanEnvironment(input)).not.toThrow();
  });

  it('requires exactly one password source per system account', () => {
    const both = baseEnvironment();
    both.systemAccounts = [
      {
        name: 'postmaster',
        domain: 'nexus-mail.test',
        role: 'user',
        passwordVariable: 'POSTMASTER_PASSWORD',
        passwordFile: '/run/hasla/postmaster',
      },
    ];
    expect(() => parsePlanEnvironment(both)).toThrow(/exactly one of passwordVariable and passwordFile/);
    const neither = baseEnvironment();
    neither.systemAccounts = [{ name: 'postmaster', domain: 'nexus-mail.test', role: 'user' }];
    expect(() => parsePlanEnvironment(neither)).toThrow(/exactly one of passwordVariable and passwordFile/);
  });

  it('reports cross-field errors together', () => {
    const input = baseEnvironment();
    input.primaryDomain = 'other.test';
    input.domains.push({ name: 'partner.test' });
    input.dkim.push({
      domain: 'ghost.test',
      selector: 'r202609',
      algorithm: 'rsa-sha256',
      privateKeyPath: '/k',
    });
    input.dkim.push({
      domain: 'nexus-mail.test',
      selector: 'r202609',
      algorithm: 'rsa-sha256',
      privateKeyPath: '/k',
    });
    input.systemAccounts.push({ name: 'abuse', domain: 'ghost.test', role: 'user', passwordVariable: 'X' });
    input.oidc = null;
    delete input.listeners.http;
    try {
      parsePlanEnvironment(input);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(PlanEnvironmentError);
      const issues = (error as PlanEnvironmentError).issues;
      expect(issues).toEqual(
        expect.arrayContaining([
          'domains: duplicate domain name',
          'primaryDomain: other.test is not in domains',
          'dkim: r202609 refers to unknown domain ghost.test',
          'dkim: duplicate selector within a domain',
          'systemAccounts: abuse refers to unknown domain ghost.test',
          'oidc: required when any domain uses the oidc directory',
          'listeners: http is required',
        ]),
      );
    }
  });
});

describe('buildPlan', () => {
  it('orders referenced objects before their users', () => {
    const objects = buildPlan(parsePlanEnvironment(baseEnvironment()), secrets).map(
      (operation) => operation.object,
    );
    expect(objects.indexOf('Directory')).toBeLessThan(objects.indexOf('Domain'));
    expect(objects.indexOf('Domain')).toBeLessThan(objects.indexOf('DkimSignature'));
    expect(objects.indexOf('Certificate')).toBeLessThan(objects.indexOf('SystemSettings'));
    expect(objects.at(-1)).toBe('Tracer');
  });

  it('links oidc domains to the mail-token directory and leaves the others internal', () => {
    const domains = find('Domain');
    expect(domains['@type']).toBe('upsert');
    const value = (domains as { value: Record<string, Record<string, unknown>> }).value;
    expect(value['dom-nexus-mail-test']).toMatchObject({
      directoryId: '#dir-nexus-mail-tokens',
      reportAddressUri: 'mailto:dmarc@nexus-mail.test',
      subAddressing: { '@type': 'Enabled' },
    });
    expect(value['dom-partner-test']).toMatchObject({ directoryId: null, reportAddressUri: null });
    expect(find('Directory')).toMatchObject({
      value: {
        'dir-nexus-mail-tokens': {
          '@type': 'Oidc',
          requireAudience: 'nexus-mail',
          requireScopes: { mail: true },
        },
      },
    });
  });

  it('makes the mail-token directory the default only when asked', () => {
    expect(() => find('Authentication')).toThrow('no Authentication operation');
    const input = baseEnvironment();
    if (!input.oidc) throw new Error('fixture has OIDC');
    input.oidc = { ...input.oidc, defaultDirectory: true };
    expect(find('Authentication', parsePlanEnvironment(input))).toEqual({
      '@type': 'update',
      object: 'Authentication',
      value: { directoryId: '#dir-nexus-mail-tokens' },
    });
  });

  it('disables sub-addressing when requested', () => {
    const input = baseEnvironment();
    input.domains[1] = { name: 'partner.test', subAddressing: false };
    const value = (
      find('Domain', parsePlanEnvironment(input)) as { value: Record<string, Record<string, unknown>> }
    ).value;
    expect(value['dom-partner-test']?.['subAddressing']).toEqual({ '@type': 'Disabled' });
  });

  it('reconciles listeners by name with TLS mode derived from the listener role', () => {
    const listeners = find('NetworkListener') as {
      '@type': string;
      value: Record<string, Record<string, unknown>>;
    };
    expect(listeners['@type']).toBe('reconcile');
    expect(listeners.value['listener-smtp']).toMatchObject({
      protocol: 'smtp',
      tlsImplicit: false,
      bind: { '127.0.0.1:12525': true },
    });
    expect(listeners.value['listener-submissions']).toMatchObject({ protocol: 'smtp', tlsImplicit: true });
    expect(listeners.value['listener-managesieve']).toMatchObject({ protocol: 'manageSieve' });
    expect(listeners.value['listener-http']).toMatchObject({ protocol: 'http', useTls: false });
  });

  it('declares DKIM keys by algorithm and references key files', () => {
    const dkim = find('DkimSignature') as { value: Record<string, Record<string, unknown>> };
    expect(dkim.value['dkim-r202609-dom-nexus-mail-test']).toMatchObject({
      '@type': 'Dkim1RsaSha256',
      domainId: '#dom-nexus-mail-test',
      privateKey: { '@type': 'File', filePath: '/run/dkim/r.key' },
    });
    expect(dkim.value['dkim-e202609-dom-nexus-mail-test']?.['@type']).toBe('Dkim1Ed25519Sha256');
  });

  it('routes non-local mail to the relay in test stacks and to MX in production', () => {
    expect(find('MtaOutboundStrategy')).toMatchObject({
      value: {
        route: { else: "'relay'", match: { '0': { if: 'is_local_domain(rcpt_domain)', then: "'local'" } } },
      },
    });
    const relay = find('MtaRoute') as { value: Record<string, Record<string, unknown>> };
    expect(relay.value['route-relay']).toMatchObject({
      '@type': 'Relay',
      port: 11025,
      authSecret: { '@type': 'None' },
    });

    const input = baseEnvironment();
    input.outbound = { mode: 'mx', ipLookup: 'v4Only' };
    input.dnsResolver = { type: 'system' };
    const env = parsePlanEnvironment(input);
    const routes = find('MtaRoute', env) as { value: Record<string, Record<string, unknown>> };
    expect(routes.value['route-mx']).toMatchObject({ '@type': 'Mx', ipLookupStrategy: 'v4Only' });
    expect(routes.value['route-relay']).toBeUndefined();
    expect(find('MtaOutboundStrategy', env)).toMatchObject({ value: { route: { else: "'mx'" } } });
    expect(find('DnsResolver', env)).toMatchObject({ value: { '@type': 'System' } });
  });

  it('checks STARTTLS, DANE and MTA-STS of the recipient domain on direct delivery only', () => {
    const input = baseEnvironment();
    input.outbound = { mode: 'mx', ipLookup: 'v4Only' };
    input.dnsResolver = { type: 'system' };
    const env = parsePlanEnvironment(input);
    expect(find('MtaTlsStrategy', env)).toMatchObject({
      '@type': 'upsert',
      matchOn: ['name'],
      value: {
        'tls-nexus': { name: 'nexus', startTls: 'optional', dane: 'optional', mtaSts: 'optional' },
      },
    });
    expect(
      (find('MtaTlsStrategy', env) as { value: Record<string, Record<string, unknown>> }).value['tls-nexus'],
    ).toMatchObject({ allowInvalidCerts: false });
    expect(find('MtaOutboundStrategy', env)).toMatchObject({ value: { tls: { else: "'nexus'" } } });

    // A relay of a test stack is a sink with a throw-away certificate: no strategy, the server default stays.
    const relay = buildPlan(parsePlanEnvironment(baseEnvironment()), secrets);
    expect(relay.map((operation) => operation.object)).not.toContain('MtaTlsStrategy');
    expect(find('MtaOutboundStrategy')).not.toHaveProperty('value.tls');
  });

  it('trusts the gateway headers and allows encryption at rest only when asked', () => {
    const objects = (env = parsePlanEnvironment(baseEnvironment())) =>
      buildPlan(env, secrets).map((operation) => operation.object);
    expect(objects()).not.toContain('Http');
    expect(objects()).not.toContain('Email');
    const input = baseEnvironment();
    input.forwardedHeaders = true;
    input.encryptionAtRest = true;
    const env = parsePlanEnvironment(input);
    expect(find('Http', env)).toEqual({ '@type': 'update', object: 'Http', value: { useXForwarded: true } });
    expect(find('Email', env)).toEqual({
      '@type': 'update',
      object: 'Email',
      value: { encryptAtRest: true },
    });
  });

  it('uses the custom resolver list in test stacks', () => {
    expect(find('DnsResolver')).toMatchObject({
      value: { '@type': 'Custom', servers: { '0': { address: '127.0.0.1', port: 15353, protocol: 'udp' } } },
    });
  });

  it('keys SMTP stage rules on listener names, not on port numbers', () => {
    const data = find('MtaStageData') as {
      value: Record<string, { else: string; match: Record<string, { if: string }> }>;
    };
    expect(data.value['addAuthResultsHeader']?.match['0']?.if).toBe("listener == 'smtp'");
    expect(data.value['maxMessageSize']?.else).toBe('52428800');
    const auth = find('MtaStageAuth') as {
      value: Record<string, { else: string; match: Record<string, { if: string; then: string }> }>;
    };
    expect(auth.value['require']?.match['0']).toEqual({ if: "listener == 'smtp'", then: 'false' });
    expect(auth.value['saslMechanisms']?.match['1']).toEqual({
      if: 'is_tls',
      then: '[plain, login, oauthbearer, xoauth2]',
    });
    expect(find('SenderAuth')).toMatchObject({
      value: {
        spfFromVerify: { else: 'disable', match: { '0': { if: "listener == 'smtp'", then: 'relaxed' } } },
        dmarcVerify: { else: 'disable', match: { '0': { if: "listener == 'smtp'", then: 'strict' } } },
        arcVerify: { match: { '0': { then: 'relaxed' } } },
      },
    });
    expect(find('MtaStageEhlo')).toMatchObject({
      value: { rejectNonFqdn: { match: { '0': { if: "listener == 'smtp'" } } } },
    });
    expect(find('MtaExtensions')).toMatchObject({
      value: { futureRelease: { match: { '0': { then: '30d' } } } },
    });
  });

  it('sets no sending or receiving limit per account and removes the ones of earlier plans', () => {
    expect(find('MtaInboundThrottle')).toMatchObject({ '@type': 'reconcile', value: {} });
    expect(JSON.stringify(find('MtaInboundThrottle'))).not.toContain('rate');
  });

  it('wires the antivirus milter at the DATA stage and lets mail through when it fails (D19)', () => {
    expect(find('MtaMilter')).toMatchObject({
      value: { 'milter-antivirus': { port: 13357, stages: { data: true }, tempFailOnError: false } },
    });
    const webhook = find('WebHook') as { value: Record<string, Record<string, unknown>> };
    expect(webhook.value['webhook-control-plane']?.['events']).toMatchObject({
      'milter.io-error': true,
      'milter.timeout': true,
      'milter.disconnected': true,
    });
  });

  it('signs webhooks with a key read from the server environment', () => {
    const webhook = find('WebHook') as { value: Record<string, Record<string, unknown>> };
    expect(webhook.value['webhook-control-plane']).toMatchObject({
      signatureKey: { '@type': 'EnvironmentVariable', variableName: 'WEBHOOK_KEY' },
      eventsPolicy: 'include',
    });
    expect(Object.keys(webhook.value['webhook-control-plane']?.['events'] as object)).toHaveLength(
      WEBHOOK_EVENTS.length,
    );
  });

  it('configures greylisting and the rules feed only when enabled', () => {
    expect(find('SpamSettings')).toMatchObject({ value: { greylistFor: null, spamFilterRulesUrl: null } });
    const input = baseEnvironment();
    input.spam = {
      greylistMinutes: 5,
      scoreSpam: 5,
      scoreReject: 15,
      rulesUrl: 'https://rules.example/rules.json.gz',
    };
    const spam = find('SpamSettings', parsePlanEnvironment(input)) as { value: Record<string, unknown> };
    expect(spam.value['greylistFor']).toBe(300_000);
    expect(spam.value['spamFilterRulesUrl']).toMatch(/^https:/);
  });

  it('restricts the administrator to loopback and resolves passwords at render time', () => {
    const accounts = find('Account') as { value: Record<string, Record<string, unknown>> };
    const admin = accounts.value['account-administrator-dom-nexus-mail-test'];
    expect(admin).toMatchObject({
      roles: { '@type': 'Admin' },
      credentials: {
        '0': {
          '@type': 'Password',
          secret: 'admin-secret',
          allowedIps: { '127.0.0.1/32': true, '::1/128': true },
        },
      },
    });
    const postmaster = accounts.value['account-postmaster-dom-nexus-mail-test'];
    expect(postmaster).toMatchObject({ roles: { '@type': 'User' } });
    expect(
      (postmaster?.['credentials'] as Record<string, Record<string, unknown>>)['0']?.['allowedIps'],
    ).toBeUndefined();
  });

  it('references a password file instead of embedding the password', () => {
    const input = baseEnvironment();
    input.systemAccounts = [
      {
        name: 'postmaster',
        domain: 'nexus-mail.test',
        role: 'user',
        passwordFile: '/run/hasla/postmaster@nexus-mail.test',
      },
    ];
    const plan = buildPlan(parsePlanEnvironment(input), (name) => {
      throw new Error(`secret ${name} resolved`);
    });
    const accounts = plan.find((op) => op.object === 'Account') as {
      value: Record<string, Record<string, unknown>>;
    };
    expect(accounts.value['account-postmaster-dom-nexus-mail-test']).toMatchObject({
      credentials: {
        '0': { '@type': 'Password', secret: { '@plik': '/run/hasla/postmaster@nexus-mail.test' } },
      },
    });
  });

  it('caps the whole server per day during warm-up and only then', () => {
    expect(() => find('MtaOutboundThrottle')).toThrow('no MtaOutboundThrottle operation');
    const input = baseEnvironment();
    input.limits.warmupMessagesPerDay = 200;
    expect(find('MtaOutboundThrottle', parsePlanEnvironment(input))).toMatchObject({
      '@type': 'upsert',
      matchOn: ['description'],
      value: {
        'throttle-warmup-day': { enable: true, key: {}, rate: { count: 200, period: 86_400_000 } },
      },
    });
  });

  it('limits the Sieve interpreter only when configured', () => {
    expect(() => find('SieveUserInterpreter')).toThrow('no SieveUserInterpreter operation');
    const input = baseEnvironment();
    input.sieve = { maxRedirects: 3, maxOutMessages: 4 };
    expect(find('SieveUserInterpreter', parsePlanEnvironment(input))).toEqual({
      '@type': 'update',
      object: 'SieveUserInterpreter',
      value: { maxRedirects: 3, maxOutMessages: 4 },
    });
  });

  it('leaves the credentials of the system accounts when asked, without resolving their secrets', () => {
    const input = { ...baseEnvironment(), accountCredentials: false };
    const plan = buildPlan(parsePlanEnvironment(input), (name) => {
      throw new Error(`secret ${name} resolved`);
    });
    const accounts = plan.find((op) => op.object === 'Account') as {
      value: Record<string, Record<string, unknown>>;
    };
    const admin = accounts.value['account-administrator-dom-nexus-mail-test'];
    expect(admin).toMatchObject({ name: 'administrator', roles: { '@type': 'Admin' } });
    expect(admin).not.toHaveProperty('credentials');
  });

  it('omits optional objects that are switched off', () => {
    const input = baseEnvironment();
    input.oidc = null;
    input.domains = [{ name: 'nexus-mail.test' }, { name: 'partner.test' }];
    input.dkim = [];
    input.antivirusMilter = null;
    input.webhook = null;
    input.systemAccounts = [];
    const objects = buildPlan(parsePlanEnvironment(input), secrets).map((operation) => operation.object);
    for (const absent of ['Directory', 'DkimSignature', 'MtaMilter', 'WebHook', 'Account']) {
      expect(objects).not.toContain(absent);
    }
  });

  it('sets the default hostname, domain and certificate', () => {
    expect(find('SystemSettings')).toMatchObject({
      value: {
        defaultHostname: 'mail.nexus-mail.test',
        defaultDomainId: '#dom-nexus-mail-test',
        defaultCertificateId: '#cert-main',
        mailExchangers: { '0': { hostname: 'mail.nexus-mail.test', priority: 10 } },
      },
    });
  });
});

describe('renderPlan and secrets', () => {
  it('renders one JSON operation per line', () => {
    const text = renderPlan(parsePlanEnvironment(baseEnvironment()), secrets);
    const lines = text.trimEnd().split('\n');
    expect(text.endsWith('\n')).toBe(true);
    for (const line of lines) expect(() => JSON.parse(line) as unknown).not.toThrow();
  });

  it('fails on a missing secret', () => {
    expect(() => environmentSecrets({})('ADMIN_PASSWORD')).toThrow(
      'Missing secret environment variable ADMIN_PASSWORD',
    );
    expect(() => environmentSecrets({ ADMIN_PASSWORD: '' })('ADMIN_PASSWORD')).toThrow();
  });
});

describe('cli', () => {
  it('prints usage without arguments', () => {
    let output = '';
    expect(run([], {}, (text) => (output += text))).toBe(2);
    expect(output).toMatch(/usage/);
  });

  it('renders a plan from an environment file', () => {
    const directory = mkdtempSync(join(tmpdir(), 'plan-'));
    onTestFinished(() => {
      rmSync(directory, { recursive: true, force: true });
    });
    const path = join(directory, 'env.json');
    writeFileSync(path, JSON.stringify(baseEnvironment()));
    let output = '';
    expect(run([path], { ADMIN_PASSWORD: 'a', POSTMASTER_PASSWORD: 'b' }, (text) => (output += text))).toBe(
      0,
    );
    expect(output.split('\n')[0]).toContain('"object":"Directory"');
  });

  it('does not combine the container environment with the host-only option', () => {
    let output = '';
    expect(run(['--container', '--without-oidc'], {}, (text) => (output += text))).toBe(2);
    expect(output).toMatch(/usage/);
  });

  it('renders a plan for a container from variables', () => {
    let output = '';
    const variables = {
      MAIL_DOMAINS: 'example.com',
      DANACO_NEXUS_1_ADMIN_PASSWORD: 'a',
      DANACO_NEXUS_1_SYSTEM_PASSWORD: 's',
    };
    expect(run(['--container'], variables, (text) => (output += text))).toBe(0);
    expect(output).toContain('0.0.0.0:25');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
