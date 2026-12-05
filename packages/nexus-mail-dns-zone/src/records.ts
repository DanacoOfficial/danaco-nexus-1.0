// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-dns-zone/src/records.ts
// Responsibility:   Implements records.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHash, createPublicKey, X509Certificate } from 'node:crypto';
import { z } from 'zod';

export type DnsRecord =
  | { type: 'A' | 'AAAA'; name: string; ttl: number; address: string }
  | { type: 'CNAME'; name: string; ttl: number; target: string }
  | { type: 'MX'; name: string; ttl: number; priority: number; exchange: string }
  | { type: 'TXT'; name: string; ttl: number; text: string }
  | { type: 'SRV'; name: string; ttl: number; priority: number; weight: number; port: number; target: string }
  | {
      type: 'CAA';
      name: string;
      ttl: number;
      flags: number;
      tag: 'issue' | 'issuewild' | 'iodef';
      value: string;
    }
  | {
      type: 'TLSA';
      name: string;
      ttl: number;
      usage: number;
      selector: number;
      matchingType: number;
      certificateHex: string;
    };

export type DnsRecordType = DnsRecord['type'];

/** Purpose of a record; the domain wizard groups records by it and explains each group. */
export type RecordPurpose =
  | 'ownership'
  | 'mail-routing'
  | 'spf'
  | 'dkim'
  | 'dmarc'
  | 'mta-sts'
  | 'tls-rpt'
  | 'dane'
  | 'client-discovery'
  | 'bimi'
  | 'certificate-authority'
  | 'host';

export interface ZoneRecord {
  record: DnsRecord;
  purpose: RecordPurpose;
  /** Required records block sending or receiving when missing; recommended ones improve deliverability. */
  required: boolean;
}

const hostname = z.string().regex(/^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/);

export const MailZoneInputSchema = z.object({
  domain: hostname,
  mailHost: hostname,
  /** Addresses of the mail host; published only when the mail host lies inside the zone. */
  mailHostAddresses: z.object({ ipv4: z.array(z.ipv4()), ipv6: z.array(z.ipv6()) }),
  /** Extra SPF mechanisms of other authorized senders (for example `include:_spf.example.net`). */
  spfExtraMechanisms: z.array(z.string().regex(/^[a-z0-9:._/-]+$/i)).default([]),
  dkim: z.array(
    z.object({
      selector: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/),
      algorithm: z.enum(['rsa-sha256', 'ed25519-sha256']),
      publicKeyPem: z.string().includes('PUBLIC KEY'),
    }),
  ),
  dmarc: z.object({
    policy: z.enum(['none', 'quarantine', 'reject']),
    aggregateReportAddress: z.email(),
    failureReportAddress: z.email().nullable(),
    percentage: z.number().int().min(0).max(100),
    strictAlignment: z.boolean(),
  }),
  mtaSts: z.object({
    mode: z.enum(['testing', 'enforce', 'none']),
    policyId: z.string().regex(/^[A-Za-z0-9]{1,32}$/),
    maxAgeSeconds: z.number().int().positive(),
  }),
  tlsReportAddress: z.email(),
  /** Host of the HTTPS services (JMAP, CalDAV, CardDAV, autoconfig). */
  webHost: hostname,
  bimiLogoUrl: z.url().nullable(),
  certificateAuthorities: z.array(z.string()).default(['letsencrypt.org']),
  /** PEM certificate of the mail host; when present, a DANE TLSA record (3 1 1) is generated. */
  daneCertificatePem: z.string().nullable(),
  ownershipToken: z
    .string()
    .regex(/^[A-Za-z0-9_-]{16,128}$/)
    .nullable(),
  ttl: z.number().int().min(60).max(86_400).default(3600),
});

export type MailZoneInput = z.input<typeof MailZoneInputSchema>;
export type MailZone = z.output<typeof MailZoneInputSchema>;

export const OWNERSHIP_RECORD_PREFIX = 'nexus-mail-verification=';

function fqdn(name: string): string {
  return name.endsWith('.') ? name : `${name}.`;
}

function isInZone(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** DKIM `p=` value: base64 DER SubjectPublicKeyInfo for RSA, raw 32-byte key for Ed25519 (RFC 8463). */
export function dkimPublicKeyValue(publicKeyPem: string, algorithm: 'rsa-sha256' | 'ed25519-sha256'): string {
  const key = createPublicKey(publicKeyPem);
  const der = key.export({ type: 'spki', format: 'der' });
  if (algorithm === 'rsa-sha256') {
    if (key.asymmetricKeyType !== 'rsa') throw new Error('DKIM rsa-sha256 selector requires an RSA key');
    return der.toString('base64');
  }
  if (key.asymmetricKeyType !== 'ed25519')
    throw new Error('DKIM ed25519-sha256 selector requires an Ed25519 key');
  // Ed25519 SPKI is a fixed 12-byte header followed by the 32-byte public key.
  return der.subarray(der.length - 32).toString('base64');
}

export function dkimRecordText(publicKeyPem: string, algorithm: 'rsa-sha256' | 'ed25519-sha256'): string {
  const keyType = algorithm === 'rsa-sha256' ? 'rsa' : 'ed25519';
  return `v=DKIM1; k=${keyType}; h=sha256; p=${dkimPublicKeyValue(publicKeyPem, algorithm)}`;
}

/** Fixed SubjectPublicKeyInfo header of an Ed25519 key (RFC 8410), followed by the 32-byte key. */
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/**
 * Inverse of {@link dkimPublicKeyValue}: the PEM public key of a DKIM key the mail server reports,
 * either as the bare `p=` value or as the whole TXT text.
 */
export function publicKeyPemFromDkim(value: string, algorithm: 'rsa-sha256' | 'ed25519-sha256'): string {
  const encoded = /(?:^|;)\s*p=([A-Za-z0-9+/=]+)/.exec(value)?.[1] ?? value.trim();
  const bytes = Buffer.from(encoded, 'base64');
  const der = algorithm === 'rsa-sha256' ? bytes : Buffer.concat([ED25519_SPKI_PREFIX, bytes]);
  return createPublicKey({ key: der, format: 'der', type: 'spki' })
    .export({ type: 'spki', format: 'pem' })
    .toString();
}

/**
 * RFC 7489 §7.1: a domain whose reports go to a mailbox in another domain must be authorized there by a
 * TXT record at `<domain>._report._dmarc.<reportDomain>`; receivers skip the report without it.
 */
export function reportAuthorizationRecord(domain: string, reportDomain: string, ttl = 3600): ZoneRecord {
  return {
    record: { type: 'TXT', name: fqdn(`${domain}._report._dmarc.${reportDomain}`), ttl, text: 'v=DMARC1' },
    purpose: 'dmarc',
    required: false,
  };
}

/** SHA-256 of the certificate's SubjectPublicKeyInfo — TLSA 3 1 1 (DANE-EE, SPKI, SHA-256). */
export function tlsaSpkiSha256(certificatePem: string): string {
  const certificate = new X509Certificate(certificatePem);
  const spki = certificate.publicKey.export({ type: 'spki', format: 'der' });
  return createHash('sha256').update(spki).digest('hex');
}

export function mtaStsPolicy(zone: Pick<MailZone, 'mailHost' | 'mtaSts'>): string {
  return [
    'version: STSv1',
    `mode: ${zone.mtaSts.mode}`,
    `mx: ${zone.mailHost}`,
    `max_age: ${zone.mtaSts.maxAgeSeconds}`,
    '',
  ].join('\r\n');
}

/** Generates every record a Nexus Mail domain needs, in a stable order. */
export function generateMailZone(input: MailZoneInput): ZoneRecord[] {
  const zone = MailZoneInputSchema.parse(input);
  const { domain, ttl } = zone;
  const at = (label: string): string => fqdn(label === '@' ? domain : `${label}.${domain}`);
  const records: ZoneRecord[] = [];
  const add = (record: DnsRecord, purpose: RecordPurpose, required: boolean): void => {
    records.push({ record, purpose, required });
  };

  if (zone.ownershipToken !== null) {
    add(
      { type: 'TXT', name: at('@'), ttl, text: `${OWNERSHIP_RECORD_PREFIX}${zone.ownershipToken}` },
      'ownership',
      true,
    );
  }

  if (isInZone(zone.mailHost, domain)) {
    for (const address of zone.mailHostAddresses.ipv4)
      add({ type: 'A', name: fqdn(zone.mailHost), ttl, address }, 'host', true);
    for (const address of zone.mailHostAddresses.ipv6)
      add({ type: 'AAAA', name: fqdn(zone.mailHost), ttl, address }, 'host', true);
  }
  add({ type: 'MX', name: at('@'), ttl, priority: 10, exchange: fqdn(zone.mailHost) }, 'mail-routing', true);

  const spf = ['v=spf1', 'mx', ...zone.spfExtraMechanisms, '-all'].join(' ');
  add({ type: 'TXT', name: at('@'), ttl, text: spf }, 'spf', true);

  for (const key of zone.dkim) {
    add(
      {
        type: 'TXT',
        name: at(`${key.selector}._domainkey`),
        ttl,
        text: dkimRecordText(key.publicKeyPem, key.algorithm),
      },
      'dkim',
      true,
    );
  }

  const alignment = zone.dmarc.strictAlignment ? 's' : 'r';
  const dmarc = [
    'v=DMARC1',
    `p=${zone.dmarc.policy}`,
    `sp=${zone.dmarc.policy}`,
    `adkim=${alignment}`,
    `aspf=${alignment}`,
    `pct=${zone.dmarc.percentage}`,
    `rua=mailto:${zone.dmarc.aggregateReportAddress}`,
    ...(zone.dmarc.failureReportAddress ? [`ruf=mailto:${zone.dmarc.failureReportAddress}`, 'fo=1'] : []),
  ].join('; ');
  add({ type: 'TXT', name: at('_dmarc'), ttl, text: dmarc }, 'dmarc', true);

  add(
    { type: 'TXT', name: at('_mta-sts'), ttl, text: `v=STSv1; id=${zone.mtaSts.policyId}` },
    'mta-sts',
    false,
  );
  add({ type: 'CNAME', name: at('mta-sts'), ttl, target: fqdn(zone.webHost) }, 'mta-sts', false);
  add(
    { type: 'TXT', name: at('_smtp._tls'), ttl, text: `v=TLSRPTv1; rua=mailto:${zone.tlsReportAddress}` },
    'tls-rpt',
    false,
  );

  if (zone.daneCertificatePem !== null) {
    add(
      {
        type: 'TLSA',
        name: fqdn(`_25._tcp.${zone.mailHost}`),
        ttl,
        usage: 3,
        selector: 1,
        matchingType: 1,
        certificateHex: tlsaSpkiSha256(zone.daneCertificatePem),
      },
      'dane',
      false,
    );
  }

  const srv = (service: string, port: number, target: string): void => {
    add(
      { type: 'SRV', name: at(`_${service}._tcp`), ttl, priority: 0, weight: 1, port, target: fqdn(target) },
      'client-discovery',
      false,
    );
  };
  // RFC 6186: a target of "." states that the service is deliberately not offered (cleartext variants).
  srv('submissions', 465, zone.mailHost);
  srv('submission', 587, zone.mailHost);
  srv('imaps', 993, zone.mailHost);
  add(
    { type: 'SRV', name: at('_imap._tcp'), ttl, priority: 0, weight: 0, port: 0, target: '.' },
    'client-discovery',
    false,
  );
  srv('pop3s', 995, zone.mailHost);
  add(
    { type: 'SRV', name: at('_pop3._tcp'), ttl, priority: 0, weight: 0, port: 0, target: '.' },
    'client-discovery',
    false,
  );
  srv('jmap', 443, zone.webHost);
  srv('caldavs', 443, zone.webHost);
  add(
    { type: 'TXT', name: at('_caldavs._tcp'), ttl, text: 'path=/.well-known/caldav' },
    'client-discovery',
    false,
  );
  srv('carddavs', 443, zone.webHost);
  add(
    { type: 'TXT', name: at('_carddavs._tcp'), ttl, text: 'path=/.well-known/carddav' },
    'client-discovery',
    false,
  );
  srv('autodiscover', 443, zone.webHost);
  add({ type: 'CNAME', name: at('autoconfig'), ttl, target: fqdn(zone.webHost) }, 'client-discovery', false);
  add(
    { type: 'CNAME', name: at('autodiscover'), ttl, target: fqdn(zone.webHost) },
    'client-discovery',
    false,
  );
  // Web Key Directory, advanced method: the control plane serves the key files at this host (ADR-0078).
  add({ type: 'CNAME', name: at('openpgpkey'), ttl, target: fqdn(zone.webHost) }, 'client-discovery', false);

  if (zone.bimiLogoUrl !== null) {
    add(
      { type: 'TXT', name: at('default._bimi'), ttl, text: `v=BIMI1; l=${zone.bimiLogoUrl};` },
      'bimi',
      false,
    );
  }
  for (const authority of zone.certificateAuthorities) {
    add(
      { type: 'CAA', name: at('@'), ttl, flags: 0, tag: 'issue', value: authority },
      'certificate-authority',
      false,
    );
  }
  add(
    { type: 'CAA', name: at('@'), ttl, flags: 0, tag: 'iodef', value: `mailto:${zone.tlsReportAddress}` },
    'certificate-authority',
    false,
  );
  return records;
}

/** Splits TXT content into RFC 1035 character-strings of at most 255 octets. */
export function splitTxt(text: string): string[] {
  const bytes = Buffer.from(text, 'utf8');
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 255) {
    chunks.push(bytes.subarray(offset, offset + 255).toString('utf8'));
  }
  return chunks.length > 0 ? chunks : [''];
}

function quoteTxt(text: string): string {
  return splitTxt(text)
    .map((chunk) => `"${chunk.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`)
    .join(' ');
}

export function formatRecord(record: DnsRecord): string {
  const head = `${record.name}\t${record.ttl}\tIN\t${record.type}\t`;
  switch (record.type) {
    case 'A':
    case 'AAAA':
      return head + record.address;
    case 'CNAME':
      return head + record.target;
    case 'MX':
      return `${head}${record.priority} ${record.exchange}`;
    case 'TXT':
      return head + quoteTxt(record.text);
    case 'SRV':
      return `${head}${record.priority} ${record.weight} ${record.port} ${record.target}`;
    case 'CAA':
      return `${head}${record.flags} ${record.tag} "${record.value}"`;
    case 'TLSA':
      return `${head}${record.usage} ${record.selector} ${record.matchingType} ${record.certificateHex}`;
  }
}

/** BIND zone file fragment with the `$ORIGIN` of the domain, ready to paste into a provider's zone editor. */
export function formatZoneFile(domain: string, records: readonly ZoneRecord[]): string {
  const lines = [`$ORIGIN ${fqdn(domain)}`, `; Nexus Mail records for ${domain}`];
  let purpose: RecordPurpose | null = null;
  for (const entry of records) {
    if (entry.purpose !== purpose) {
      purpose = entry.purpose;
      lines.push(`; ${purpose}`);
    }
    lines.push(formatRecord(entry.record));
  }
  return `${lines.join('\n')}\n`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
