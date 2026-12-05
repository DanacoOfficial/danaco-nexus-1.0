#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus-mail-server/dev-environment.mjs
// Responsibility:   Implements dev-environment.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Writes the Stalwart plan environment and the DNS records of the local development stack.
// Usage: node scripts/dev-environment.mjs <run-directory>
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicKey } from 'node:crypto';
import { join } from 'node:path';
import { generateMailZone } from '@nexus-mail/dns-zone';

const run = process.argv[2];
if (!run) {
  process.stderr.write('usage: dev-environment.mjs <run-directory>\n');
  process.exit(2);
}

const ports = JSON.parse(
  readFileSync(new URL('./stalwart/environments/dev-ports.json', import.meta.url), 'utf8'),
);
// example.edu signs in with mail tokens of the control plane (OIDC directory); the others use the internal one.
const localDomains = ['example.com', 'example.net', 'example.edu'];
const oidcDomains = new Set(['example.edu']);
// example.org plays a remote sender: its DKIM key is held by the tests, its SPF authorizes 127.0.0.1.
const zoneDomains = [...localDomains, 'example.org'];
const selectors = [
  { selector: 'r202609', algorithm: 'rsa-sha256', file: 'rsa.key' },
  { selector: 'e202609', algorithm: 'ed25519-sha256', file: 'ed25519.key' },
];

const publicPem = (path) =>
  createPublicKey(readFileSync(path, 'utf8')).export({ type: 'spki', format: 'pem' }).toString();

const environment = {
  hostname: 'mail.example.com',
  primaryDomain: 'example.com',
  domains: localDomains.map((name) => ({
    name,
    directory: oidcDomains.has(name) ? 'oidc' : 'internal',
    reportAddress: `dmarc@${name}`,
  })),
  listeners: Object.fromEntries(
    Object.entries(ports.stalwart).map(([name, port]) => [name, `127.0.0.1:${port}`]),
  ),
  certificate: { certificatePath: join(run, 'tls/mail.crt'), privateKeyPath: join(run, 'tls/mail.key') },
  dkim: localDomains.flatMap((domain) =>
    selectors.map((key) => ({
      domain,
      selector: key.selector,
      algorithm: key.algorithm,
      privateKeyPath: join(run, 'dkim', domain, key.file),
    })),
  ),
  dnsResolver: { type: 'custom', servers: [{ address: '127.0.0.1', port: ports.dns, protocol: 'udp' }] },
  outbound: {
    mode: 'relay',
    host: '127.0.0.1',
    port: ports.sinkSmtp,
    implicitTls: false,
    allowInvalidCerts: true,
  },
  antivirusMilter: { host: '127.0.0.1', port: ports.milter },
  webhook: {
    url: `http://127.0.0.1:${ports.controlPlane}/internal/webhooks/stalwart`,
    signatureKeyVariable: 'DANACO_NEXUS_1_WEBHOOK_KEY',
  },
  oidc: {
    issuerUrl: `http://127.0.0.1:${ports.controlPlane}/mail-tokens`,
    audience: 'nexus-mail',
    scopes: ['mail'],
    usernameClaim: 'email',
  },
  limits: {
    maxMessageSizeBytes: 52_428_800,
    maxRecipients: 100,
    futureReleaseMaxDays: 30,
    outbound: { perHour: 100, perDay: 400, newAccountPerDay: 30, newAccountList: 'new-accounts' },
  },
  spam: {
    greylistMinutes: 0,
    scoreSpam: 5,
    // Rejection is off in the development stack so spam lands in the Junk folder where tests inspect it.
    scoreReject: 0,
    rulesUrl:
      'https://github.com/stalwartlabs/spam-filter/releases/download/v3.0.2/spam-filter-rules.json.gz',
  },
  systemAccounts: [
    { name: 'administrator', domain: 'example.com', role: 'admin', passwordVariable: 'DANACO_NEXUS_1_ADMIN_PASSWORD' },
    ...localDomains.flatMap((domain) =>
      ['postmaster', 'abuse', 'dmarc', 'tlsrpt'].map((name) => ({
        name,
        domain,
        role: 'user',
        passwordVariable: 'DANACO_NEXUS_1_SYSTEM_PASSWORD',
      })),
    ),
  ],
  logDirectory: join(run, 'stalwart/logs'),
  logLevel: 'info',
};

const records = zoneDomains.flatMap((domain) =>
  generateMailZone({
    domain,
    mailHost: `mail.${domain}`,
    mailHostAddresses: { ipv4: ['127.0.0.1'], ipv6: [] },
    spfExtraMechanisms: ['ip4:127.0.0.1'],
    dkim: selectors.map((key) => ({
      selector: key.selector,
      algorithm: key.algorithm,
      publicKeyPem: publicPem(join(run, 'dkim', domain, key.file)),
    })),
    dmarc: {
      policy: 'reject',
      aggregateReportAddress: `dmarc@${domain}`,
      failureReportAddress: null,
      percentage: 100,
      strictAlignment: false,
    },
    mtaSts: { mode: 'testing', policyId: '20260929', maxAgeSeconds: 86_400 },
    tlsReportAddress: `tlsrpt@${domain}`,
    webHost: `mail.${domain}`,
    bimiLogoUrl: null,
    daneCertificatePem: null,
    ownershipToken: null,
    ttl: 60,
  }),
);

writeFileSync(join(run, 'environment.json'), `${JSON.stringify(environment, null, 2)}\n`);
writeFileSync(join(run, 'dns/records.json'), `${JSON.stringify(records, null, 2)}\n`);
process.stdout.write(`environment.json and dns/records.json written (${records.length} records)\n`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
