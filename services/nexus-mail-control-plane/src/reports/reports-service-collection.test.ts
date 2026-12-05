// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/reports/reports-service-collection.test.ts
// Responsibility:   Implements reports-service-collection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Logger } from '@nestjs/common';
import { StalwartError } from '@nexus-mail/stalwart-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../config.js';
import { ReportsService } from './reports.service.js';

beforeEach(() => {
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const NOW = new Date('2026-10-01T12:00:00Z');
const begin = Date.UTC(2026, 8, 14) / 1000;

const dmarcXml = (domain: string) =>
  `<feedback><report_metadata><org_name>google.com</org_name><report_id>r-1</report_id>
   <date_range><begin>${begin}</begin><end>${begin + 86_400}</end></date_range></report_metadata>
   <policy_published><domain>${domain}</domain><p>reject</p></policy_published>
   <record><row><source_ip>192.0.2.1</source_ip><count>3</count>
   <policy_evaluated><disposition>none</disposition><dkim>pass</dkim><spf>pass</spf></policy_evaluated></row></record></feedback>`;

const tlsJson = (domains: string[]) =>
  JSON.stringify({
    'organization-name': 'Google Inc.',
    'date-range': {
      'start-datetime': new Date(begin * 1000).toISOString(),
      'end-datetime': new Date((begin + 86_400) * 1000).toISOString(),
    },
    'report-id': 't-1',
    policies: domains.map((domain) => ({
      policy: { 'policy-type': 'sts', 'policy-domain': domain },
      summary: { 'total-successful-session-count': 5, 'total-failure-session-count': 0 },
    })),
  });

interface Options {
  /** What the mailbox of `dmarc@` holds: one message with one attachment of this content. */
  content: string;
  hosted?: string[];
  insert?: () => Promise<boolean>;
  findAccount?: (name: string) => Promise<{ id: string } | null>;
  download?: () => Promise<Buffer>;
}

/** The service with doubles for the mail server and the stores; only `dmarc@` has a message. */
function build(options: Options) {
  const hosted = new Set(options.hosted ?? ['example.com']);
  const stalwart = {
    findAccount: vi.fn(
      options.findAccount ??
        ((name: string) => Promise.resolve({ id: name === 'dmarc' ? 'acc' : 'acc-tls' })),
    ),
    attachedEmailsWithout: vi.fn((id: string) =>
      Promise.resolve(
        id === 'acc'
          ? [
              {
                id: 'e1',
                attachments: [{ blobId: 'b1', name: 'report.xml', type: 'application/xml', size: 10 }],
              },
            ]
          : [],
      ),
    ),
    downloadBlob: vi.fn(options.download ?? (() => Promise.resolve(Buffer.from(options.content)))),
    addKeyword: vi.fn(() => Promise.resolve()),
    destroyEmailsBefore: vi.fn(() => Promise.resolve(0)),
  };
  const insert = options.insert ?? (() => Promise.resolve(true));
  const store = {
    insertDmarc: vi.fn(insert),
    insertTls: vi.fn(insert),
    recordJob: vi.fn(() => Promise.resolve()),
  };
  const controlStore = { domain: vi.fn((domain: string) => Promise.resolve(hosted.has(domain) ? {} : null)) };
  const config = {
    REPORT_DOMAIN: 'example.com',
    SYSTEM_DOMAINS: [],
    REPORT_BATCH_SIZE: 10,
    REPORT_MAX_ATTACHMENT_BYTES: 1000,
    REPORT_MAIL_RETENTION_DAYS: 30,
    REPORT_DATA_RETENTION_DAYS: 400,
  } as unknown as AppConfig;
  const service = new ReportsService(
    config,
    stalwart as never,
    () => NOW,
    store as never,
    controlStore as never,
  );
  return { service, stalwart, store };
}

describe('collecting reports: what is counted and what stops a mailbox', () => {
  it('counts a mailbox the mail server does not have as missing', async () => {
    const { service, stalwart } = build({
      content: '',
      findAccount: () => Promise.reject(new StalwartError('No such account', 'notFound', 404)),
    });
    const run = await service.collect();
    expect(run).toMatchObject({ missing: 2, mailboxes: 0, failedMailboxes: 0 });
    expect(stalwart.attachedEmailsWithout).not.toHaveBeenCalled();
  });

  it('counts a mailbox as failed when looking it up fails for another reason', async () => {
    const { service } = build({
      content: '',
      findAccount: () => Promise.reject(new StalwartError('Server error', 'http', 500)),
    });
    expect(await service.collect()).toMatchObject({ missing: 0, failedMailboxes: 2 });
  });

  it('skips an attachment the mail server refuses to deliver because it is too large', async () => {
    const { service, stalwart } = build({
      content: '',
      download: () => Promise.reject(new StalwartError('Too large', 'tooLarge', 413)),
    });
    const run = await service.collect();
    expect(run).toMatchObject({ skipped: 1, stored: 0, failedMailboxes: 0 });
    expect(stalwart.addKeyword).toHaveBeenCalledWith('acc', ['e1'], '$processed');
  });

  it('fails the mailbox, and does not mark its messages, when a download fails for another reason', async () => {
    const { service, stalwart } = build({
      content: '',
      download: () => Promise.reject(new StalwartError('Server error', 'http', 500)),
    });
    expect(await service.collect()).toMatchObject({ failedMailboxes: 1 });
    expect(stalwart.addKeyword).not.toHaveBeenCalledWith('acc', expect.anything(), expect.anything());
  });
});

describe('collecting reports: ownership and duplicates', () => {
  it('counts a DMARC report about a domain this installation does not host as foreign and stores nothing', async () => {
    const { service, store } = build({ content: dmarcXml('other.example') });
    expect(await service.collect()).toMatchObject({ foreign: 1, stored: 0, duplicates: 0 });
    expect(store.insertDmarc).not.toHaveBeenCalled();
  });

  it('counts a DMARC report that was stored before as a duplicate', async () => {
    const { service } = build({ content: dmarcXml('example.com'), insert: () => Promise.resolve(false) });
    expect(await service.collect()).toMatchObject({ foreign: 0, stored: 0, duplicates: 1 });
  });

  it('fails the mailbox when storing a report fails with an error that is not a parse error', async () => {
    const { service } = build({
      content: dmarcXml('example.com'),
      insert: () => Promise.reject(new Error('database down')),
    });
    expect(await service.collect()).toMatchObject({ failedMailboxes: 1, stored: 0, failed: 0 });
  });

  it('sorts the policies of a TLS report into stored, foreign and duplicate ones', async () => {
    let calls = 0;
    const { service } = build({
      content: tlsJson(['example.com', 'other.example', 'example.com']),
      insert: () => Promise.resolve(++calls === 1),
    });
    expect(await service.collect()).toMatchObject({ stored: 1, foreign: 1, duplicates: 1 });
  });
});

describe('summaries', () => {
  it('lists days oldest first and failure types by the number of sessions', async () => {
    const day = (date: string) => new Date(`${date}T10:00:00Z`);
    const row = (sourceIp: string, count: number, reportedAt: Date) => ({
      sourceIp,
      count,
      disposition: 'none',
      dkim: 'pass',
      spf: 'pass',
      reportedAt,
    });
    const store = {
      dmarcRows: () =>
        Promise.resolve({
          reports: 3,
          rows: [
            row('192.0.2.1', 5, day('2026-09-20')),
            row('198.51.100.7', 9, day('2026-09-18')),
            row('192.0.2.1', 1, day('2026-09-19')),
          ],
        }),
      tlsRows: () =>
        Promise.resolve([
          {
            successfulSessions: 10,
            failedSessions: 2,
            failures: [
              { resultType: 'certificate-expired', sessions: 1 },
              { resultType: 'validation-failure', sessions: 5 },
            ],
          },
          {
            successfulSessions: 1,
            failedSessions: 1,
            failures: [{ resultType: 'certificate-expired', sessions: 2 }],
          },
        ]),
    };
    const service = new ReportsService(
      { REPORT_DATA_RETENTION_DAYS: 400 } as unknown as AppConfig,
      {} as never,
      () => NOW,
      store as never,
      {} as never,
    );
    const dmarc = await service.dmarcSummary('Example.com');
    expect(dmarc.byDay.map((entry) => entry.date)).toEqual(['2026-09-18', '2026-09-19', '2026-09-20']);
    expect(dmarc.bySource.map((entry) => [entry.sourceIp, entry.messages])).toEqual([
      ['198.51.100.7', 9],
      ['192.0.2.1', 6],
    ]);
    const tls = await service.tlsSummary('example.com');
    expect(tls.failures).toEqual([
      { resultType: 'validation-failure', sessions: 5 },
      { resultType: 'certificate-expired', sessions: 3 },
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
