// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-dns-zone/src/dns-zone.test.ts
// Responsibility:   Implements dns-zone.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { generateKeyPairSync } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import dnsPacket from 'dns-packet';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { run } from './cli.js';
import { loadRecords } from './dev-server-cli.js';
import {
  dkimPublicKeyValue,
  dkimRecordText,
  formatRecord,
  formatZoneFile,
  generateMailZone,
  mtaStsPolicy,
  publicKeyPemFromDkim,
  reportAuthorizationRecord,
  splitTxt,
  tlsaSpkiSha256,
  type DnsRecord,
  type MailZoneInput,
} from './records.js';
import { DevDnsServer } from './server.js';
import { checkRecord, sameData, serverQuery, verifyZone } from './verify.js';
import { fromAnswer, queryDns, toAnswer } from './wire.js';

const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ed = generateKeyPairSync('ed25519');
const rsaPem = rsa.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const edPem = ed.publicKey.export({ type: 'spki', format: 'pem' }).toString();

const directory = mkdtempSync(join(tmpdir(), 'dns-zone-'));
afterAll(() => rmSync(directory, { recursive: true, force: true }));
execFileSync(
  'openssl',
  [
    'req',
    '-x509',
    '-newkey',
    'ec',
    '-pkeyopt',
    'ec_paramgen_curve:P-256',
    '-nodes',
    '-days',
    '1',
    '-subj',
    '/CN=mail.nexus-mail.test',
    '-keyout',
    join(directory, 'k.pem'),
    '-out',
    join(directory, 'c.pem'),
  ],
  { stdio: 'ignore' },
);
const certificatePem = readFileSync(join(directory, 'c.pem'), 'utf8');

function zoneInput(): MailZoneInput {
  return {
    domain: 'nexus-mail.test',
    mailHost: 'mail.nexus-mail.test',
    mailHostAddresses: { ipv4: ['127.0.0.1'], ipv6: ['::1'] },
    dkim: [
      { selector: 'r202609', algorithm: 'rsa-sha256', publicKeyPem: rsaPem },
      { selector: 'e202609', algorithm: 'ed25519-sha256', publicKeyPem: edPem },
    ],
    dmarc: {
      policy: 'reject',
      aggregateReportAddress: 'dmarc@nexus-mail.test',
      failureReportAddress: 'dmarc@nexus-mail.test',
      percentage: 100,
      strictAlignment: true,
    },
    mtaSts: { mode: 'enforce', policyId: '20260929', maxAgeSeconds: 604800 },
    tlsReportAddress: 'tlsrpt@nexus-mail.test',
    webHost: 'mail.nexus-mail.test',
    bimiLogoUrl: 'https://nexus-mail.test/bimi.svg',
    daneCertificatePem: certificatePem,
    ownershipToken: 'abcdefghijklmnop1234',
  };
}

describe('DKIM keys reported by the mail server', () => {
  it('rebuilds the PEM key from the bare p= value and from the whole TXT text', () => {
    for (const [pem, algorithm] of [
      [rsaPem, 'rsa-sha256'],
      [edPem, 'ed25519-sha256'],
    ] as const) {
      const value = dkimPublicKeyValue(pem, algorithm);
      expect(publicKeyPemFromDkim(value, algorithm)).toBe(pem);
      expect(publicKeyPemFromDkim(dkimRecordText(pem, algorithm), algorithm)).toBe(pem);
    }
  });
});

describe('report authorization record', () => {
  it('authorizes the external report address of a customer domain (RFC 7489 §7.1)', () => {
    expect(reportAuthorizationRecord('klient.example', 'danaco-nexus.pl')).toEqual({
      record: {
        type: 'TXT',
        name: 'klient.example._report._dmarc.danaco-nexus.pl.',
        ttl: 3600,
        text: 'v=DMARC1',
      },
      purpose: 'dmarc',
      required: false,
    });
  });

  it('is not part of the customer zone, which does not host the report domain', () => {
    expect(
      generateMailZone(zoneInput()).some((entry) => entry.record.name.includes('._report._dmarc.')),
    ).toBe(false);
  });
});

describe('generateMailZone', () => {
  const records = generateMailZone(zoneInput());

  it('points openpgpkey at the web host, where the control plane serves the key directory', () => {
    expect(
      records.filter((entry) => entry.record.name === 'openpgpkey.nexus-mail.test.' && entry.record.type === 'CNAME'),
    ).toHaveLength(1);
  });

  const byName = (name: string, type: string) =>
    records.filter((entry) => entry.record.name === name && entry.record.type === type);

  it('publishes the mail routing, SPF, DKIM and DMARC records as required', () => {
    expect(byName('nexus-mail.test.', 'MX')[0]).toMatchObject({
      required: true,
      record: { priority: 10, exchange: 'mail.nexus-mail.test.' },
    });
    expect(byName('mail.nexus-mail.test.', 'A')[0]?.record).toMatchObject({ address: '127.0.0.1' });
    expect(byName('mail.nexus-mail.test.', 'AAAA')[0]?.record).toMatchObject({ address: '::1' });
    const txt = byName('nexus-mail.test.', 'TXT').map((entry) => (entry.record as { text: string }).text);
    expect(txt).toContain('v=spf1 mx -all');
    expect(txt).toContain('nexus-mail-verification=abcdefghijklmnop1234');
    expect(
      (byName('r202609._domainkey.nexus-mail.test.', 'TXT')[0]?.record as { text: string }).text,
    ).toMatch(/^v=DKIM1; k=rsa; h=sha256; p=MII/);
    expect(
      (byName('e202609._domainkey.nexus-mail.test.', 'TXT')[0]?.record as { text: string }).text,
    ).toMatch(/^v=DKIM1; k=ed25519; h=sha256; p=.{44}$/);
    expect((byName('_dmarc.nexus-mail.test.', 'TXT')[0]?.record as { text: string }).text).toBe(
      'v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; pct=100; rua=mailto:dmarc@nexus-mail.test; ruf=mailto:dmarc@nexus-mail.test; fo=1',
    );
  });

  it('publishes transport security, discovery and brand records as optional', () => {
    expect(byName('_mta-sts.nexus-mail.test.', 'TXT')[0]).toMatchObject({
      required: false,
      record: { text: 'v=STSv1; id=20260929' },
    });
    expect(byName('_smtp._tls.nexus-mail.test.', 'TXT')[0]?.record).toMatchObject({
      text: 'v=TLSRPTv1; rua=mailto:tlsrpt@nexus-mail.test',
    });
    expect(byName('_25._tcp.mail.nexus-mail.test.', 'TLSA')[0]?.record).toMatchObject({
      usage: 3,
      selector: 1,
      matchingType: 1,
      certificateHex: tlsaSpkiSha256(certificatePem),
    });
    expect(byName('_submissions._tcp.nexus-mail.test.', 'SRV')[0]?.record).toMatchObject({
      port: 465,
      target: 'mail.nexus-mail.test.',
    });
    expect(byName('_imap._tcp.nexus-mail.test.', 'SRV')[0]?.record).toMatchObject({ port: 0, target: '.' });
    expect(byName('autoconfig.nexus-mail.test.', 'CNAME')).toHaveLength(1);
    expect(byName('default._bimi.nexus-mail.test.', 'TXT')[0]?.record).toMatchObject({
      text: 'v=BIMI1; l=https://nexus-mail.test/bimi.svg;',
    });
    expect(byName('nexus-mail.test.', 'CAA').map((entry) => (entry.record as { tag: string }).tag)).toEqual([
      'issue',
      'iodef',
    ]);
  });

  it('skips optional parts and host records outside the zone', () => {
    const input = {
      ...zoneInput(),
      mailHost: 'mx.provider.test',
      dkim: [],
      bimiLogoUrl: null,
      daneCertificatePem: null,
      ownershipToken: null,
      dmarc: {
        policy: 'none' as const,
        aggregateReportAddress: 'r@nexus-mail.test',
        failureReportAddress: null,
        percentage: 100,
        strictAlignment: false,
      },
      spfExtraMechanisms: ['include:_spf.provider.test'],
    };
    const other = generateMailZone(input);
    expect(other.some((entry) => entry.record.type === 'A')).toBe(false);
    expect(
      other.some(
        (entry) => entry.purpose === 'bimi' || entry.purpose === 'dane' || entry.purpose === 'ownership',
      ),
    ).toBe(false);
    expect(other.find((entry) => entry.purpose === 'spf')?.record).toMatchObject({
      text: 'v=spf1 mx include:_spf.provider.test -all',
    });
    expect(other.find((entry) => entry.purpose === 'dmarc')?.record).toMatchObject({
      text: 'v=DMARC1; p=none; sp=none; adkim=r; aspf=r; pct=100; rua=mailto:r@nexus-mail.test',
    });
  });

  it('rejects keys of the wrong algorithm', () => {
    expect(() => dkimPublicKeyValue(edPem, 'rsa-sha256')).toThrow(/RSA/);
    expect(() => dkimPublicKeyValue(rsaPem, 'ed25519-sha256')).toThrow(/Ed25519/);
    expect(dkimRecordText(edPem, 'ed25519-sha256')).toContain('k=ed25519');
  });

  it('renders the MTA-STS policy with CRLF line endings', () => {
    expect(
      mtaStsPolicy({
        mailHost: 'mail.nexus-mail.test',
        mtaSts: { mode: 'enforce', policyId: 'x', maxAgeSeconds: 86400 },
      }),
    ).toBe('version: STSv1\r\nmode: enforce\r\nmx: mail.nexus-mail.test\r\nmax_age: 86400\r\n');
  });
});

describe('formatting', () => {
  it('splits long TXT data into 255-octet strings', () => {
    expect(splitTxt('')).toEqual(['']);
    const chunks = splitTxt('a'.repeat(600));
    expect(chunks.map((chunk) => chunk.length)).toEqual([255, 255, 90]);
  });

  it('formats every record type in BIND syntax', () => {
    const records: DnsRecord[] = [
      { type: 'A', name: 'a.test.', ttl: 60, address: '192.0.2.1' },
      { type: 'CNAME', name: 'c.test.', ttl: 60, target: 't.test.' },
      { type: 'MX', name: 'test.', ttl: 60, priority: 10, exchange: 'mx.test.' },
      { type: 'TXT', name: 'test.', ttl: 60, text: 'say "hi" \\ there' },
      { type: 'SRV', name: '_s._tcp.test.', ttl: 60, priority: 0, weight: 1, port: 993, target: 'mx.test.' },
      { type: 'CAA', name: 'test.', ttl: 60, flags: 0, tag: 'issue', value: 'letsencrypt.org' },
      {
        type: 'TLSA',
        name: '_25._tcp.mx.test.',
        ttl: 60,
        usage: 3,
        selector: 1,
        matchingType: 1,
        certificateHex: 'ab',
      },
    ];
    expect(records.map(formatRecord)).toEqual([
      'a.test.\t60\tIN\tA\t192.0.2.1',
      'c.test.\t60\tIN\tCNAME\tt.test.',
      'test.\t60\tIN\tMX\t10 mx.test.',
      'test.\t60\tIN\tTXT\t"say \\"hi\\" \\\\ there"',
      '_s._tcp.test.\t60\tIN\tSRV\t0 1 993 mx.test.',
      'test.\t60\tIN\tCAA\t0 issue "letsencrypt.org"',
      '_25._tcp.mx.test.\t60\tIN\tTLSA\t3 1 1 ab',
    ]);
    const zone = formatZoneFile('nexus-mail.test', generateMailZone(zoneInput()));
    expect(zone.startsWith('$ORIGIN nexus-mail.test.\n')).toBe(true);
    expect(zone).toContain('; dkim\n');
  });
});

describe('wire conversion', () => {
  it('round-trips every record type through dns-packet', () => {
    for (const entry of generateMailZone(zoneInput())) {
      const encoded = dnsPacket.encode({ type: 'response', answers: [toAnswer(entry.record)] });
      const decoded = fromAnswer(dnsPacket.decode(encoded).answers![0]!);
      expect(decoded).not.toBeNull();
      expect(sameData(entry.record, decoded!)).toBe(true);
    }
  });

  it('fills defaults for optional answer fields', () => {
    expect(fromAnswer({ type: 'MX', name: 'x', data: { exchange: 'mx.x' } })).toMatchObject({
      priority: 0,
      ttl: 0,
    });
    expect(fromAnswer({ type: 'SRV', name: 'x', data: { port: 1, target: 't' } })).toMatchObject({
      priority: 0,
      weight: 0,
    });
    expect(fromAnswer({ type: 'CAA', name: 'x', data: { tag: 'issue', value: 'ca' } })).toMatchObject({
      flags: 0,
    });
    expect(
      fromAnswer({
        type: 'OPT',
        name: '.',
        udpPayloadSize: 512,
        extendedRcode: 0,
        ednsVersion: 0,
        flags: 0,
        flag_do: false,
        options: [],
      }),
    ).toBeNull();
    expect(fromAnswer({ type: 'CNAME', name: '', data: '' })).toMatchObject({ name: '.', target: '.' });
  });

  it('ignores unsupported answer types', () => {
    expect(fromAnswer({ type: 'NS', name: 'x', data: 'ns.x' })).toBeNull();
  });

  it('accepts TXT data given as a plain string', () => {
    expect(fromAnswer({ type: 'TXT', name: 'x', data: 'plain' })).toMatchObject({
      text: 'plain',
      name: 'x.',
    });
  });
});

/**
 * Listens on a random port pair (UDP and TCP share the number, so port 0 cannot be used); a port another
 * process holds is skipped instead of failing the test.
 */
async function listenOnFreePort(server: DevDnsServer, low: number): Promise<number> {
  for (let attempt = 1; ; attempt += 1) {
    const port = low + Math.floor(Math.random() * 20_000);
    try {
      await server.listen('127.0.0.1', port);
      return port;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE' || attempt === 10) throw error;
      // The UDP socket may have bound before TCP failed.
      await server.close();
    }
  }
}

describe('DevDnsServer and verification', () => {
  const server = new DevDnsServer();
  const address = { host: '127.0.0.1', port: 0 };
  const zone = generateMailZone(zoneInput());

  beforeAll(async () => {
    address.port = await listenOnFreePort(server, 20_000);
  });
  afterAll(async () => {
    await server.close();
  });

  it('answers authoritatively and reports NXDOMAIN for unknown names', async () => {
    server.setRecords(zone.map((entry) => entry.record));
    const mx = await queryDns(address, 'nexus-mail.test', 'MX');
    expect(mx[0]).toMatchObject({ exchange: 'mail.nexus-mail.test.' });
    expect(await queryDns(address, 'unknown.test', 'A')).toEqual([]);
    const response = dnsPacket.decode(
      server.answer(
        dnsPacket.encode({ type: 'query', id: 7, questions: [{ type: 'A', name: 'unknown.test' }] }),
      ),
    );
    expect((response.flags ?? 0) & 0x0f).toBe(3);
    expect(
      (dnsPacket.decode(server.answer(dnsPacket.encode({ type: 'query', id: 8, questions: [] }))).flags ??
        0) & 0x0f,
    ).toBe(0);
  });

  it('follows CNAME records for other query types', async () => {
    const answers = await queryDns(address, 'autoconfig.nexus-mail.test', 'A');
    expect(answers).toEqual([]);
    const response = dnsPacket.decode(
      server.answer(
        dnsPacket.encode({
          type: 'query',
          id: 9,
          questions: [{ type: 'A', name: 'autoconfig.nexus-mail.test' }],
        }),
      ),
    );
    expect(response.answers?.[0]?.type).toBe('CNAME');
  });

  it('falls back to TCP for answers larger than a UDP datagram', async () => {
    const big: DnsRecord[] = Array.from({ length: 12 }, (_, index) => ({
      type: 'TXT',
      name: 'big.test.',
      ttl: 60,
      text: `${index}-${'x'.repeat(200)}`,
    }));
    server.setRecords(big);
    const answers = await queryDns(address, 'big.test', 'TXT');
    expect(answers).toHaveLength(12);
  });

  it('honours the EDNS(0) payload size of the client instead of truncating at 512 octets', () => {
    const big: DnsRecord[] = Array.from({ length: 3 }, (_, index) => ({
      type: 'TXT',
      name: 'edns.test.',
      ttl: 60,
      text: `${index}-${'y'.repeat(200)}`,
    }));
    server.setRecords(big);
    const query = (additionals: dnsPacket.Answer[]) =>
      Buffer.from(
        dnsPacket.encode({
          type: 'query',
          id: 1,
          questions: [{ type: 'TXT', name: 'edns.test' }],
          additionals,
        }),
      );
    const plain = server.respond(query([]));
    expect(plain.udpLimit).toBe(512);
    const edns = server.respond(
      query([
        {
          type: 'OPT',
          name: '.',
          udpPayloadSize: 1232,
          extendedRcode: 0,
          ednsVersion: 0,
          flags: 0,
          flag_do: false,
          options: [],
        },
      ]),
    );
    expect(edns.udpLimit).toBe(1232);
    expect(edns.response.length).toBeGreaterThan(512);
    expect(dnsPacket.decode(edns.response).additionals?.[0]?.type).toBe('OPT');
  });

  it('marks a published zone as ready', async () => {
    server.setRecords(zone.map((entry) => entry.record));
    const result = await verifyZone(zone, serverQuery(address));
    expect(result.checks.filter((check) => check.status !== 'ok')).toEqual([]);
    expect(result.ready).toBe(true);
  });

  it('detects missing, differing and duplicated records', async () => {
    const spf = zone.find((entry) => entry.purpose === 'spf')!;
    const dmarc = zone.find((entry) => entry.purpose === 'dmarc')!;
    const mx = zone.find((entry) => entry.purpose === 'mail-routing')!;
    server.setRecords([
      { type: 'TXT', name: 'nexus-mail.test.', ttl: 60, text: 'v=spf1 mx -all' },
      { type: 'TXT', name: 'nexus-mail.test.', ttl: 60, text: 'v=spf1 a -all' },
      { type: 'TXT', name: '_dmarc.nexus-mail.test.', ttl: 60, text: 'v=DMARC1; p=none' },
    ]);
    const query = serverQuery(address);
    expect((await checkRecord(spf, query)).detail).toBe('more than one v=spf1 record published');
    expect((await checkRecord(dmarc, query)).status).toBe('mismatch');
    expect((await checkRecord(mx, query)).status).toBe('missing');
    const failing = await checkRecord(mx, () => Promise.reject(new Error('timeout')));
    expect(failing).toMatchObject({ status: 'error', detail: 'timeout' });
    const result = await verifyZone(zone, query);
    expect(result.ready).toBe(false);
  });

  it('compares record data field by field', () => {
    const a: DnsRecord = { type: 'A', name: 'x.', ttl: 1, address: '192.0.2.1' };
    expect(sameData(a, { type: 'CNAME', name: 'x.', ttl: 1, target: 'y.' })).toBe(false);
    expect(
      sameData(
        { type: 'CAA', name: 'x.', ttl: 1, flags: 0, tag: 'issue', value: 'a' },
        { type: 'CAA', name: 'x.', ttl: 5, flags: 0, tag: 'issue', value: 'a' },
      ),
    ).toBe(true);
    expect(
      sameData(
        { type: 'TXT', name: 'x.', ttl: 1, text: 'v=spf1  mx -all' },
        { type: 'TXT', name: 'x.', ttl: 1, text: 'v=spf1 mx -all' },
      ),
    ).toBe(true);
  });

  it('reports a DNS error status and times out on a silent server', async () => {
    const silent = await import('node:dgram').then((dgram) => dgram.createSocket('udp4'));
    await new Promise<void>((resolve) =>
      silent.bind(0, '127.0.0.1', () => {
        resolve();
      }),
    );
    const port = silent.address().port;
    await expect(queryDns({ host: '127.0.0.1', port }, 'x.test', 'A', 200)).rejects.toThrow(/timed out/);
    silent.close();
  });
});

describe('error paths of the wire client and server', () => {
  it('closes a server that never listened', async () => {
    await expect(new DevDnsServer().close()).resolves.toBeUndefined();
  });

  it('drops a TCP client that sends a malformed message', async () => {
    const server = new DevDnsServer();
    const port = await listenOnFreePort(server, 40_000);
    const net = await import('node:net');
    const closed = await new Promise<boolean>((resolve) => {
      const socket = net.connect(port, '127.0.0.1', () => socket.write(Buffer.from([0, 3, 1, 2, 3])));
      socket.on('close', () => {
        resolve(true);
      });
      socket.on('error', () => {
        resolve(true);
      });
    });
    expect(closed).toBe(true);
    await server.close();
  });

  it('turns server failures and transport errors into rejections', async () => {
    const dgram = await import('node:dgram');
    const failing = dgram.createSocket('udp4');
    failing.on('message', (message, remote) => {
      const request = dnsPacket.decode(message);
      failing.send(
        dnsPacket.encode({ type: 'response', id: request.id ?? 0, flags: 2 }),
        remote.port,
        remote.address,
      );
    });
    await new Promise<void>((resolve) =>
      failing.bind(0, '127.0.0.1', () => {
        resolve();
      }),
    );
    await expect(
      queryDns({ host: '127.0.0.1', port: failing.address().port }, 'x.test', 'A'),
    ).rejects.toThrow(/SERVFAIL/);
    failing.close();

    const truncating = dgram.createSocket('udp4');
    truncating.on('message', (message, remote) => {
      const request = dnsPacket.decode(message);
      truncating.send(
        dnsPacket.encode({ type: 'response', id: request.id ?? 0, flags: dnsPacket.TRUNCATED_RESPONSE }),
        remote.port,
        remote.address,
      );
    });
    await new Promise<void>((resolve) =>
      truncating.bind(0, '127.0.0.1', () => {
        resolve();
      }),
    );
    // No TCP listener on that port: the fallback fails with a connection error.
    await expect(
      queryDns({ host: '127.0.0.1', port: truncating.address().port }, 'x.test', 'A', 500),
    ).rejects.toThrow();
    truncating.close();

    const net = await import('node:net');
    const mute = net.createServer(() => undefined);
    await new Promise<void>((resolve) =>
      mute.listen(0, '127.0.0.1', () => {
        resolve();
      }),
    );
    const mutePort = (mute.address() as { port: number }).port;
    const truncatingOnMute = dgram.createSocket('udp4');
    truncatingOnMute.on('message', (message, remote) => {
      const request = dnsPacket.decode(message);
      truncatingOnMute.send(
        dnsPacket.encode({ type: 'response', id: request.id ?? 0, flags: dnsPacket.TRUNCATED_RESPONSE }),
        remote.port,
        remote.address,
      );
    });
    await new Promise<void>((resolve) =>
      truncatingOnMute.bind(mutePort, '127.0.0.1', () => {
        resolve();
      }),
    );
    await expect(queryDns({ host: '127.0.0.1', port: mutePort }, 'x.test', 'A', 300)).rejects.toThrow(
      /TCP query timed out/,
    );
    truncatingOnMute.close();
    mute.close();

    await expect(queryDns({ host: 'no-such-host.invalid', port: 53 }, 'x.test', 'A', 2000)).rejects.toThrow();
  });

  it('serves over IPv6 and answers queries without an id or question list', async () => {
    const server = new DevDnsServer([{ type: 'A', name: 'v6.test.', ttl: 60, address: '192.0.2.7' }]);
    const port = 40_000 + Math.floor(Math.random() * 20_000);
    await server.listen('::1', port);
    expect(await queryDns({ host: '::1', port }, 'v6.test', 'A')).toMatchObject([{ address: '192.0.2.7' }]);
    await server.close();
    const bare = Buffer.from(dnsPacket.encode({ type: 'query', questions: [] }));
    expect(dnsPacket.decode(server.answer(bare)).questions).toEqual([]);
  });

  it('publishes host records when the mail host is the domain itself', () => {
    const records = generateMailZone({ ...zoneInput(), mailHost: 'nexus-mail.test' });
    expect(
      records.some((entry) => entry.record.type === 'A' && entry.record.name === 'nexus-mail.test.'),
    ).toBe(true);
  });
});

describe('command line', () => {
  const inputPath = join(directory, 'zone.json');
  writeFileSync(inputPath, JSON.stringify(zoneInput()));

  it('prints usage for unknown commands', async () => {
    let output = '';
    expect(await run(['nope'], (text) => (output += text))).toBe(2);
    expect(output).toMatch(/usage/);
  });

  it('generates a BIND fragment or JSON', async () => {
    let bind = '';
    expect(await run(['generate', inputPath], (text) => (bind += text))).toBe(0);
    expect(bind).toContain('$ORIGIN nexus-mail.test.');
    let json = '';
    await run(['generate', inputPath, '--json'], (text) => (json += text));
    expect(JSON.parse(json)).toHaveLength(generateMailZone(zoneInput()).length);
  });

  it('verifies against a server and requires its address', async () => {
    let output = '';
    expect(await run(['verify', inputPath], (text) => (output += text))).toBe(2);
    const server = new DevDnsServer(generateMailZone(zoneInput()).map((entry) => entry.record));
    const port = await listenOnFreePort(server, 40_000);
    output = '';
    expect(await run(['verify', inputPath, `127.0.0.1:${port}`], (text) => (output += text))).toBe(0);
    expect(output).toContain('READY');
    server.setRecords([]);
    output = '';
    expect(await run(['verify', inputPath, `127.0.0.1:${port}`], (text) => (output += text))).toBe(1);
    expect(output).toContain('NOT READY');
    await server.close();
  });

  it('loads records files in both supported shapes', () => {
    const zonePath = join(directory, 'records.json');
    const zone = generateMailZone(zoneInput());
    writeFileSync(zonePath, JSON.stringify(zone));
    expect(loadRecords(zonePath)).toEqual(zone.map((entry) => entry.record));
    writeFileSync(zonePath, JSON.stringify(zone.map((entry) => entry.record)));
    expect(loadRecords(zonePath)).toHaveLength(zone.length);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
