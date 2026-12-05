// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/reports/reports.test.ts
// Responsibility:   Implements reports.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { StalwartError } from '@nexus-mail/stalwart-client';
import request from 'supertest';
import { deflateRawSync, gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from '../test-support/harness.js';
import { MAX_REPORT_BYTES, readReportAttachment } from './archive.js';
import { parseDmarcReport, parseTlsReport } from './formats.js';
import { childrenNamed, parseXml, ReportParseError, textAt } from './xml.js';

const DAY = 86_400;
const begin = Date.UTC(2026, 8, 14) / 1000;

function dmarcXml(
  overrides: { domain?: string; reportId?: string; rows?: string; org?: string } = {},
): string {
  const rows =
    overrides.rows ??
    `<record><row><source_ip>192.0.2.1</source_ip><count>10</count>
       <policy_evaluated><disposition>none</disposition><dkim>pass</dkim><spf>pass</spf></policy_evaluated></row>
       <identifiers><header_from>Example.com</header_from></identifiers></record>
     <record><row><source_ip>198.51.100.7</source_ip><count>3</count>
       <policy_evaluated><disposition>reject</disposition><dkim>fail</dkim><spf>fail</spf></policy_evaluated></row>
       <identifiers><header_from>example.com</header_from></identifiers></record>
     <record><row><source_ip>192.0.2.1</source_ip><count>2</count>
       <policy_evaluated><disposition>quarantine</disposition><dkim>fail</dkim><spf>pass</spf></policy_evaluated></row>
       <identifiers><header_from>example.com</header_from></identifiers></record>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- generated -->
<feedback>
  <report_metadata><org_name>${overrides.org ?? 'google.com'}</org_name><email>noreply-dmarc@google.com</email>
    <report_id>${overrides.reportId ?? 'r-1'}</report_id>
    <date_range><begin>${begin}</begin><end>${begin + DAY}</end></date_range></report_metadata>
  <policy_published><domain>${overrides.domain ?? 'example.com'}</domain><p>reject</p></policy_published>
  ${rows}
</feedback>`;
}

function tlsJson(domain = 'example.com', reportId = 't-1'): string {
  return JSON.stringify({
    'organization-name': 'Google Inc.',
    'date-range': {
      'start-datetime': new Date(begin * 1000).toISOString(),
      'end-datetime': new Date((begin + DAY) * 1000).toISOString(),
    },
    'report-id': reportId,
    policies: [
      {
        policy: { 'policy-type': 'sts', 'policy-domain': domain },
        summary: { 'total-successful-session-count': 90, 'total-failure-session-count': 4 },
        'failure-details': [
          { 'result-type': 'certificate-expired', 'failed-session-count': 3 },
          { 'result-type': 'certificate-expired', 'failed-session-count': 1 },
        ],
      },
    ],
  });
}

/** A ZIP archive with one entry, stored or deflated, the way mail systems send DMARC reports. */
function zip(name: string, content: string, deflate: boolean): Buffer {
  const data = Buffer.from(content);
  const body = deflate ? deflateRawSync(data) : data;
  const fileName = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(deflate ? 8 : 0, 8);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(fileName.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(deflate ? 8 : 0, 10);
  central.writeUInt32LE(body.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(fileName.length, 28);
  central.writeUInt32LE(0, 42);
  const directoryOffset = local.length + fileName.length + body.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + fileName.length, 12);
  end.writeUInt32LE(directoryOffset, 16);
  return Buffer.concat([local, fileName, body, central, fileName, end]);
}

describe('xml', () => {
  it('parses nested elements, entities, CDATA, comments and self-closing tags', () => {
    const root = parseXml(
      '<?xml version="1.0"?><a x="1 > 0"><!-- c --><b>1 &amp; 2 &#65;&#x42; &unknown;</b><c/><d><![CDATA[<raw>]]></d></a>',
    );
    expect(root.name).toBe('a');
    expect(textAt(root, 'b')).toBe('1 & 2 AB &unknown;');
    expect(childrenNamed(root, 'C')).toHaveLength(1);
    expect(textAt(root, 'd')).toBe('<raw>');
    expect(textAt(root, 'missing', 'deeper')).toBeNull();
    expect(textAt(root, 'c')).toBeNull();
  });

  it.each([
    ['<!DOCTYPE a [<!ENTITY x "y">]><a/>', 'declarations'],
    ['<a><b></a>', 'nest'],
    ['<a>', 'not closed'],
    ['</a>', 'nest'],
    ['<a><!-- never closed </a>', 'not closed'],
    ['<a><![CDATA[x</a>', 'not closed'],
    ['<a b="x</a>', 'not closed'],
    ['<1a/>', 'name'],
    ['<a/><b/>', 'single root'],
    ['', 'single root'],
  ])('rejects %s', (source, reason) => {
    expect(() => parseXml(source)).toThrow(ReportParseError);
    expect(() => parseXml(source)).toThrow(reason);
  });

  it('caps nesting depth and the number of elements', () => {
    expect(() => parseXml(`${'<a>'.repeat(40)}${'</a>'.repeat(40)}`)).toThrow('nested too deeply');
    expect(() => parseXml(`<a>${'<b/>'.repeat(500_001)}</a>`)).toThrow('too many elements');
  });

  it('keeps text outside the root out of the root element', () => {
    expect(parseXml('<a>x</a>\n').text).toBe('x');
  });
});

describe('DMARC aggregate report', () => {
  it('reads metadata, policy and rows', () => {
    const report = parseDmarcReport(dmarcXml());
    expect(report).toMatchObject({
      reporter: 'google.com',
      reportId: 'r-1',
      domain: 'example.com',
      policy: 'reject',
      beginsAt: new Date(begin * 1000),
      endsAt: new Date((begin + DAY) * 1000),
    });
    expect(report.rows).toEqual([
      {
        sourceIp: '192.0.2.1',
        count: 10,
        disposition: 'none',
        dkim: 'pass',
        spf: 'pass',
        headerFrom: 'example.com',
      },
      {
        sourceIp: '198.51.100.7',
        count: 3,
        disposition: 'reject',
        dkim: 'fail',
        spf: 'fail',
        headerFrom: 'example.com',
      },
      {
        sourceIp: '192.0.2.1',
        count: 2,
        disposition: 'quarantine',
        dkim: 'fail',
        spf: 'pass',
        headerFrom: 'example.com',
      },
    ]);
  });

  it('treats unknown results as failures and unknown dispositions as none', () => {
    const rows = `<record><row><source_ip>192.0.2.9</source_ip><count>1</count>
      <policy_evaluated><disposition>weird</disposition><dkim>neutral</dkim></policy_evaluated></row></record>`;
    expect(parseDmarcReport(dmarcXml({ rows })).rows[0]).toMatchObject({
      disposition: 'none',
      dkim: 'fail',
      spf: 'fail',
      headerFrom: '',
    });
  });

  it.each([
    ['<other/>', 'not a DMARC report'],
    [dmarcXml().replace('<org_name>google.com</org_name>', ''), 'no reporter'],
    [dmarcXml().replace(`<begin>${begin}</begin>`, '<begin>soon</begin>'), 'invalid start time'],
    [dmarcXml().replace(`<end>${begin + DAY}</end>`, ''), 'no end time'],
    [dmarcXml({ rows: '<record><row><count>1</count></row></record>' }), 'no source address'],
    [
      dmarcXml({ rows: '<record><row><source_ip>192.0.2.1</source_ip><count>-4</count></row></record>' }),
      'invalid message count',
    ],
  ])('rejects a malformed report (%#)', (xml, reason) => {
    expect(() => parseDmarcReport(xml)).toThrow(reason);
  });

  it('refuses a report with too many rows', () => {
    const row = '<record><row><source_ip>192.0.2.1</source_ip><count>1</count></row></record>';
    expect(() => parseDmarcReport(dmarcXml({ rows: row.repeat(100_001) }))).toThrow('too many rows');
  });
});

describe('TLS report', () => {
  it('returns one record per policy with failures summed by type', () => {
    expect(parseTlsReport(tlsJson())).toEqual([
      {
        reporter: 'Google Inc.',
        reportId: 't-1',
        domain: 'example.com',
        beginsAt: new Date(begin * 1000),
        endsAt: new Date((begin + DAY) * 1000),
        successfulSessions: 90,
        failedSessions: 4,
        failures: [{ resultType: 'certificate-expired', sessions: 4 }],
      },
    ]);
  });

  it('defaults a missing summary to zero and rejects documents that are no report', () => {
    const minimal = JSON.parse(tlsJson()) as { policies: Record<string, unknown>[] };
    delete minimal.policies[0]?.['summary'];
    delete minimal.policies[0]?.['failure-details'];
    expect(parseTlsReport(JSON.stringify(minimal))[0]).toMatchObject({ successfulSessions: 0, failures: [] });
    expect(() => parseTlsReport('{')).toThrow('not JSON');
    expect(() => parseTlsReport('{"a":1}')).toThrow('not a TLS report');
  });
});

describe('report attachments', () => {
  it('reads plain, gzip and ZIP (stored and deflated) documents and classifies them', () => {
    const xml = dmarcXml();
    for (const data of [
      Buffer.from(`\uFEFF  ${xml}`),
      gzipSync(xml),
      zip('r.xml', xml, true),
      zip('r.xml', xml, false),
    ]) {
      expect(readReportAttachment(data)).toEqual({ kind: 'xml', content: xml.replace(/^\s+/, '') });
    }
    expect(readReportAttachment(Buffer.from(tlsJson()))?.kind).toBe('json');
    expect(readReportAttachment(gzipSync(tlsJson()))?.kind).toBe('json');
  });

  it('returns null for content that is no report', () => {
    expect(readReportAttachment(Buffer.from('GIF89a....'))).toBeNull();
    expect(readReportAttachment(Buffer.alloc(0))).toBeNull();
  });

  it('refuses damaged archives and decompression bombs', () => {
    expect(() => readReportAttachment(Buffer.from([0x1f, 0x8b, 0, 0, 0]))).toThrow('cannot be decompressed');
    const bomb = gzipSync(Buffer.alloc(MAX_REPORT_BYTES + 1024));
    expect(() => readReportAttachment(bomb)).toThrow('cannot be decompressed');
    const good = zip('r.xml', dmarcXml(), true);
    expect(() => readReportAttachment(good.subarray(0, good.length - 22))).toThrow('no end record');
    const brokenCentral = Buffer.from(good);
    brokenCentral.writeUInt32LE(0, good.length - 22 + 16);
    expect(() => readReportAttachment(brokenCentral)).toThrow('central directory');
    const badMethod = Buffer.from(good);
    badMethod.writeUInt16LE(99, good.length - 22 - 46 - 5 + 10);
    expect(() => readReportAttachment(badMethod)).toThrow('method is not supported');
  });
});

let h: Harness;
const api = () => request(h.app.getHttpServer());

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

async function reportMailbox(name: string): Promise<string> {
  return h.stalwart.createUser({ name, domain: 'example.com' });
}

function message(
  id: string,
  attachments: { blobId: string; name: string; type: string; size: number }[],
  extra: Partial<{ keywords: string[] }> = {},
) {
  return {
    id,
    blobId: `raw-${id}`,
    receivedAt: '2026-09-14T12:00:00Z',
    subject: `Report ${id}`,
    mailboxIds: ['inbox'],
    keywords: extra.keywords ?? [],
    attachments,
    raw: '',
  };
}

describe('collecting reports', () => {
  it('stores DMARC and TLS reports once, marks the messages and counts every kind of outcome', async () => {
    const dmarc = await reportMailbox('dmarc');
    const tlsrpt = await reportMailbox('tlsrpt');
    h.stalwart.blobs.set('d1', gzipSync(dmarcXml()));
    h.stalwart.blobs.set(
      'd2',
      zip('other.xml', dmarcXml({ domain: 'foreign.example', reportId: 'r-2' }), true),
    );
    h.stalwart.blobs.set('d3', Buffer.from('logo'));
    h.stalwart.blobs.set('d4', Buffer.from('<feedback><broken'));
    h.stalwart.blobs.set('t1', gzipSync(tlsJson()));
    h.stalwart.blobs.set('d1again', gzipSync(dmarcXml()));
    h.stalwart.messages.set(dmarc, [
      message('m1', [
        { blobId: 'd1', name: 'google.com!example.com.xml.gz', type: 'application/gzip', size: 200 },
      ]),
      message('m2', [
        { blobId: 'd2', name: 'foreign.zip', type: 'application/zip', size: 300 },
        { blobId: 'd3', name: 'logo.png', type: 'image/png', size: 4 },
        { blobId: 'd4', name: 'broken.xml', type: 'text/xml', size: 20 },
        { blobId: 'huge', name: 'huge.xml', type: 'text/xml', size: 999_999_999 },
      ]),
      message('m3', [{ blobId: 'd1again', name: 'again.xml.gz', type: 'application/gzip', size: 200 }]),
      message('done', [{ blobId: 'd1', name: 'x', type: 'application/gzip', size: 1 }], {
        keywords: ['$processed'],
      }),
    ]);
    h.stalwart.messages.set(tlsrpt, [
      message('m4', [{ blobId: 't1', name: 'tls.json.gz', type: 'application/tlsrpt+gzip', size: 100 }]),
    ]);

    const run = await api().post('/v1/reports/maintenance/collect').set(h.auth).expect(200);
    expect(run.body).toEqual({
      mailboxes: 2,
      missing: 0,
      messages: 4,
      stored: 2,
      duplicates: 1,
      foreign: 1,
      skipped: 2,
      failed: 1,
      failedMailboxes: 0,
      purgedMessages: 0,
    });
    expect(h.stalwart.messages.get(dmarc)?.map((m) => [m.id, m.keywords.includes('$processed')])).toEqual([
      ['m1', true],
      ['m2', true],
      ['m3', true],
      ['done', true],
    ]);

    const summary = await api()
      .get('/v1/reports/dmarc')
      .query({ domain: 'Example.com' })
      .set(h.auth)
      .expect(200);
    expect(summary.body).toMatchObject({
      domain: 'example.com',
      reports: 1,
      messages: 15,
      dmarcPass: 12,
      dmarcFail: 3,
      quarantined: 2,
      rejected: 3,
      bySource: [
        { sourceIp: '192.0.2.1', messages: 12, dmarcPass: 12, dmarcFail: 0 },
        { sourceIp: '198.51.100.7', messages: 3, dmarcPass: 0, dmarcFail: 3 },
      ],
      byDay: [{ date: '2026-09-14', messages: 15, dmarcPass: 12 }],
    });

    const tls = await api().get('/v1/reports/tls').query({ domain: 'example.com' }).set(h.auth).expect(200);
    expect(tls.body).toMatchObject({
      reports: 1,
      successfulSessions: 90,
      failedSessions: 4,
      failures: [{ resultType: 'certificate-expired', sessions: 4 }],
    });

    const second = await api().post('/v1/reports/maintenance/collect').set(h.auth).expect(200);
    expect(second.body).toMatchObject({ messages: 0, stored: 0 });
  });

  it('counts report mailboxes the server does not have and mailboxes it fails on', async () => {
    const empty = await api().post('/v1/reports/maintenance/collect').set(h.auth).expect(200);
    expect(empty.body).toMatchObject({ mailboxes: 0, missing: 2, failedMailboxes: 0 });
    await reportMailbox('dmarc');
    h.stalwart.failNext = new StalwartError('down', 'network', 503, true);
    const failing = await api().post('/v1/reports/maintenance/collect').set(h.auth).expect(200);
    expect(failing.body).toMatchObject({ failedMailboxes: 1, missing: 1 });
  });

  it('removes report messages older than the mail retention', async () => {
    const dmarc = await reportMailbox('dmarc');
    h.stalwart.emails.set(dmarc, [new Date('2026-07-01T00:00:00Z'), new Date('2026-09-14T00:00:00Z')]);
    const run = await api().post('/v1/reports/maintenance/collect').set(h.auth).expect(200);
    expect(run.body).toMatchObject({ purgedMessages: 1 });
  });

  it('records the run for monitoring and purges parsed data after its retention', async () => {
    const dmarc = await reportMailbox('dmarc');
    h.stalwart.blobs.set('d1', gzipSync(dmarcXml()));
    h.stalwart.messages.set(dmarc, [
      message('m1', [{ blobId: 'd1', name: 'r.xml.gz', type: 'application/gzip', size: 200 }]),
    ]);
    await api().post('/v1/reports/maintenance/collect').set(h.auth).expect(200);
    const monitoring = await api().get('/v1/monitoring').set(h.auth).expect(200);
    expect(monitoring.body.reports).toEqual({
      lastCollectedAt: '2026-09-15T10:00:00.000Z',
      failedMailboxes: 0,
    });
    expect((await api().post('/v1/reports/maintenance/purge').set(h.auth).expect(200)).body).toEqual({
      deleted: 0,
    });
    h.now.value = new Date('2028-01-01T00:00:00Z');
    expect((await api().post('/v1/reports/maintenance/purge').set(h.auth).expect(200)).body).toEqual({
      deleted: 1,
    });
  });
});

describe('report queries', () => {
  it('validates the range and requires a service token', async () => {
    await api().get('/v1/reports/dmarc').query({ domain: 'example.com' }).expect(401);
    await api().get('/v1/reports/dmarc').set(h.auth).expect(400);
    const tooWide = await api()
      .get('/v1/reports/tls')
      .query({ domain: 'example.com', from: '2020-01-01T00:00:00Z', to: '2026-09-15T00:00:00Z' })
      .set(h.auth)
      .expect(400);
    expect(tooWide.body.type).toContain('range-invalid');
    await api()
      .get('/v1/reports/dmarc')
      .query({ domain: 'example.com', from: '2026-09-15T00:00:00Z', to: '2026-09-14T00:00:00Z' })
      .set(h.auth)
      .expect(400);
  });

  it('summarizes an empty period', async () => {
    const summary = await api()
      .get('/v1/reports/dmarc')
      .query({ domain: 'example.com' })
      .set(h.auth)
      .expect(200);
    expect(summary.body).toMatchObject({ reports: 0, messages: 0, bySource: [], byDay: [] });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
