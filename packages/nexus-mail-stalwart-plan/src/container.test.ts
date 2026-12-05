// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-plan/src/container.test.ts
// Responsibility:   Implements container.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { containerEnvironment } from './container.js';
import { PlanEnvironmentError } from './environment.js';
import { environmentSecrets, renderPlan } from './plan.js';

const BASE = {
  MAIL_DOMAINS: 'Example.com, example.net',
  OIDC_DOMAINS: 'example.net',
  MAIL_TOKEN_ISSUER: 'http://control-plane:13002/mail-tokens',
  CONTROL_PLANE_URL: 'http://control-plane:13002/',
  CLAMAV_MILTER: 'clamd:7357',
  DKIM_SELECTOR_SUFFIX: '202610',
};

describe('containerEnvironment', () => {
  it('describes a containerised server with direct delivery, milter, webhook and OIDC domains', () => {
    const environment = containerEnvironment(BASE);
    expect(environment).toMatchObject({
      hostname: 'mail.example.com',
      primaryDomain: 'example.com',
      outbound: { mode: 'mx', ipLookup: 'v4ThenV6' },
      antivirusMilter: { host: 'clamd', port: 7357 },
      webhook: {
        url: 'http://control-plane:13002/internal/webhooks/stalwart',
        signatureKeyVariable: 'DANACO_NEXUS_1_WEBHOOK_KEY',
      },
      oidc: {
        issuerUrl: 'http://control-plane:13002/mail-tokens',
        audience: 'nexus-mail',
        defaultDirectory: true,
      },
      dnsResolver: { type: 'system' },
      certificate: {
        certificatePath: '/etc/stalwart/tls/mail.crt',
        privateKeyPath: '/etc/stalwart/tls/mail.key',
      },
      spam: { scoreReject: 15 },
      logLevel: 'info',
      proxyTrustedNetworks: [],
    });
    expect(environment.listeners.smtp).toBe('0.0.0.0:25');
    expect(environment.domains.map((domain) => `${domain.name}:${domain.directory}`)).toEqual([
      'example.com:internal',
      'example.net:oidc',
    ]);
    expect(environment.dkim.map((key) => `${key.domain}/${key.selector}`)).toEqual([
      'example.com/r202610',
      'example.com/e202610',
      'example.net/r202610',
      'example.net/e202610',
    ]);
    expect(environment.systemAccounts).toHaveLength(10);
    expect(environment.systemAccounts[1]).toMatchObject({ name: 'no-reply', domain: 'example.com' });
    expect(
      renderPlan(
        environment,
        environmentSecrets({ DANACO_NEXUS_1_ADMIN_PASSWORD: 'a', DANACO_NEXUS_1_SYSTEM_PASSWORD: 's', DANACO_NEXUS_1_WEBHOOK_KEY: 'w' }),
      ),
    ).toContain('example.net');
  });

  it('relays through a fixed host and uses custom directories and settings', () => {
    const environment = containerEnvironment({
      MAIL_DOMAINS: 'example.com',
      MAIL_HOSTNAME: 'MX.example.com',
      OUTBOUND_RELAY: 'smarthost.example.net:587',
      TLS_DIR: '/tls/',
      DKIM_DIR: '/keys/',
      SPAM_REJECT_SCORE: '12',
      LOG_LEVEL: 'warn',
      PROXY_TRUSTED_NETWORKS: '172.16.0.0/12',
    });
    expect(environment).toMatchObject({
      hostname: 'mx.example.com',
      outbound: {
        mode: 'relay',
        host: 'smarthost.example.net',
        port: 587,
        implicitTls: false,
        allowInvalidCerts: false,
      },
      antivirusMilter: null,
      webhook: null,
      oidc: null,
      certificate: { certificatePath: '/tls/mail.crt' },
      spam: { scoreReject: 12 },
      logLevel: 'warn',
      proxyTrustedNetworks: ['172.16.0.0/12'],
    });
    expect(environment.dkim[0]).toMatchObject({
      selector: 'r1',
      privateKeyPath: '/keys/example.com/rsa.key',
    });
  });

  it("sets the system accounts' credentials unless told to leave them", () => {
    expect(containerEnvironment(BASE).accountCredentials).toBe(true);
    expect(containerEnvironment({ ...BASE, ACCOUNT_CREDENTIALS: 'false' }).accountCredentials).toBe(false);
  });

  it('limits Sieve by default and takes spam, greylisting and warm-up settings from variables', () => {
    const defaults = containerEnvironment(BASE);
    expect(defaults.sieve).toEqual({ maxRedirects: 3, maxOutMessages: 3 });
    expect(defaults.spam.greylistMinutes).toBe(0);
    expect(defaults.limits.warmupMessagesPerDay).toBeNull();
    const tuned = containerEnvironment({
      ...BASE,
      SIEVE_MAX_REDIRECTS: '2',
      SIEVE_MAX_OUT_MESSAGES: '5',
      SPAM_GREYLIST_MINUTES: '4',
      WARMUP_DAILY_LIMIT: '150',
    });
    expect(tuned.sieve).toEqual({ maxRedirects: 2, maxOutMessages: 5 });
    expect(tuned.spam.greylistMinutes).toBe(4);
    expect(tuned.limits.warmupMessagesPerDay).toBe(150);
  });

  it('trusts the gateway headers only on request and offers encryption at rest unless told otherwise', () => {
    const defaults = containerEnvironment(BASE);
    expect(defaults.forwardedHeaders).toBe(false);
    expect(defaults.encryptionAtRest).toBe(true);
    const tuned = containerEnvironment({
      ...BASE,
      TRUST_FORWARDED_HEADERS: 'true',
      ENCRYPTION_AT_REST: 'false',
    });
    expect(tuned.forwardedHeaders).toBe(true);
    expect(tuned.encryptionAtRest).toBe(false);
  });

  it('keeps the internal directory as default on request', () => {
    expect(containerEnvironment({ ...BASE, OIDC_DEFAULT_DIRECTORY: 'false' }).oidc?.defaultDirectory).toBe(
      false,
    );
  });

  it('refuses incomplete settings', () => {
    expect(() => containerEnvironment({})).toThrow(PlanEnvironmentError);
    expect(() => containerEnvironment({ MAIL_DOMAINS: 'example.com', OIDC_DOMAINS: 'example.com' })).toThrow(
      'oidc',
    );
    expect(() => containerEnvironment({ MAIL_DOMAINS: 'example.com', CLAMAV_MILTER: 'clamd' })).toThrow(
      'host:port',
    );
    expect(() => containerEnvironment({ MAIL_DOMAINS: 'example.com', OUTBOUND_RELAY: ':25' })).toThrow(
      'host:port',
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
