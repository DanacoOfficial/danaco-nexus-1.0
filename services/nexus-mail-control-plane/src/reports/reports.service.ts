// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/reports/reports.service.ts
// Responsibility:   Implements reports.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable, Logger } from '@nestjs/common';
import { type StalwartAdminClient, StalwartError } from '@nexus-mail/stalwart-client';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore } from '../database/store.js';
import { normalizeDomain } from '../domains/domains.service.js';
import { DomainProblem, errorName } from '../problem.js';
import { CLOCK, type Clock, STALWART } from '../tokens.js';
import { readReportAttachment } from './archive.js';
import { parseDmarcReport, parseTlsReport } from './formats.js';
import { ReportsStore } from './reports.store.js';
import { ReportParseError } from './xml.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Keyword that marks a report message as read, so the next run takes only new ones. */
export const PROCESSED_KEYWORD = '$processed';
export const COLLECT_JOB = 'collect-reports';
const REPORT_MAILBOXES = ['dmarc', 'tlsrpt'] as const;

export interface CollectRun {
  mailboxes: number;
  /** Report mailboxes the mail server does not have (yet). */
  missing: number;
  messages: number;
  stored: number;
  duplicates: number;
  /** Reports about domains this installation does not host. */
  foreign: number;
  /** Attachments that are no report (signatures, images) or too large. */
  skipped: number;
  /** Attachments that claim to be a report but are malformed. */
  failed: number;
  /** Mailboxes the mail server failed on; the next run retries them. */
  failedMailboxes: number;
  purgedMessages: number;
}

export interface DmarcSummary {
  domain: string;
  from: string;
  to: string;
  reports: number;
  messages: number;
  dmarcPass: number;
  dmarcFail: number;
  quarantined: number;
  rejected: number;
  bySource: { sourceIp: string; messages: number; dmarcPass: number; dmarcFail: number }[];
  byDay: { date: string; messages: number; dmarcPass: number }[];
}

export interface TlsSummary {
  domain: string;
  from: string;
  to: string;
  reports: number;
  successfulSessions: number;
  failedSessions: number;
  failures: { resultType: string; sessions: number }[];
}

const TOP_SOURCES = 25;

/**
 * Aggregate reports (DMARC, RFC 7489; SMTP TLS, RFC 8460) that other mail systems send to the `dmarc@` and
 * `tlsrpt@` mailboxes of the report and system domains: read from those mailboxes, stored as data and
 * summarized per domain for the administration portal.
 */
@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly store: ReportsStore,
    private readonly controlStore: ControlPlaneStore,
  ) {}

  /** `dmarc@` and `tlsrpt@` of the report domain and of every system domain. */
  reportMailboxes(): { name: string; domain: string }[] {
    const domains = new Set([this.config.REPORT_DOMAIN, ...this.config.SYSTEM_DOMAINS]);
    return [...domains].flatMap((domain) => REPORT_MAILBOXES.map((name) => ({ name, domain })));
  }

  async collect(): Promise<CollectRun> {
    const run: CollectRun = {
      mailboxes: 0,
      missing: 0,
      messages: 0,
      stored: 0,
      duplicates: 0,
      foreign: 0,
      skipped: 0,
      failed: 0,
      failedMailboxes: 0,
      purgedMessages: 0,
    };
    for (const mailbox of this.reportMailboxes()) {
      try {
        await this.collectMailbox(mailbox, run);
      } catch (error) {
        run.failedMailboxes += 1;
        this.logger.warn({ event: 'reports.mailbox-failed', mailbox: mailbox.name, error: errorName(error) });
      }
    }
    await this.store.recordJob(COLLECT_JOB, this.clock(), { ...run });
    this.logger.log({ event: 'reports.collected', ...run });
    return run;
  }

  private async collectMailbox(mailbox: { name: string; domain: string }, run: CollectRun): Promise<void> {
    const account = await this.stalwart.findAccount(mailbox.name, mailbox.domain).catch((error: unknown) => {
      if (error instanceof StalwartError && error.isNotFound) return null;
      throw error;
    });
    if (!account) {
      run.missing += 1;
      return;
    }
    run.mailboxes += 1;
    const emails = await this.stalwart.attachedEmailsWithout(
      account.id,
      PROCESSED_KEYWORD,
      this.config.REPORT_BATCH_SIZE,
    );
    for (const email of emails) {
      run.messages += 1;
      for (const attachment of email.attachments) {
        if (attachment.size > this.config.REPORT_MAX_ATTACHMENT_BYTES) {
          run.skipped += 1;
          continue;
        }
        await this.ingest(account.id, attachment, run);
      }
    }
    // Messages whose attachments were malformed are marked too: they would never parse on a retry.
    await this.stalwart.addKeyword(
      account.id,
      emails.map((email) => email.id),
      PROCESSED_KEYWORD,
    );
    const before = new Date(this.clock().getTime() - this.config.REPORT_MAIL_RETENTION_DAYS * DAY_MS);
    run.purgedMessages += await this.stalwart.destroyEmailsBefore(
      account.id,
      before,
      this.config.REPORT_BATCH_SIZE,
    );
  }

  private async ingest(
    accountId: string,
    attachment: { blobId: string; name: string; type: string },
    run: CollectRun,
  ): Promise<void> {
    let data: Buffer;
    try {
      data = await this.stalwart.downloadBlob(accountId, attachment, this.config.REPORT_MAX_ATTACHMENT_BYTES);
    } catch (error) {
      if (error instanceof StalwartError && error.type === 'tooLarge') {
        run.skipped += 1;
        return;
      }
      throw error;
    }
    const receivedAt = this.clock();
    try {
      const document = readReportAttachment(data);
      if (document === null) {
        run.skipped += 1;
      } else if (document.kind === 'xml') {
        const report = parseDmarcReport(document.content);
        if (!(await this.hosts(report.domain))) run.foreign += 1;
        else if (await this.store.insertDmarc(report, receivedAt)) run.stored += 1;
        else run.duplicates += 1;
      } else {
        for (const report of parseTlsReport(document.content)) {
          if (!(await this.hosts(report.domain))) run.foreign += 1;
          else if (await this.store.insertTls(report, receivedAt)) run.stored += 1;
          else run.duplicates += 1;
        }
      }
    } catch (error) {
      if (!(error instanceof ReportParseError)) throw error;
      run.failed += 1;
    }
  }

  private async hosts(domain: string): Promise<boolean> {
    return (await this.controlStore.domain(domain)) !== null;
  }

  /** Daily job: drops parsed reports older than the data retention period. */
  async purge(): Promise<{ deleted: number }> {
    const before = new Date(this.clock().getTime() - this.config.REPORT_DATA_RETENTION_DAYS * DAY_MS);
    return { deleted: await this.store.purgeReceivedBefore(before) };
  }

  private range(from: Date | undefined, to: Date | undefined): { from: Date; to: Date } {
    const end = to ?? this.clock();
    const start = from ?? new Date(end.getTime() - 30 * DAY_MS);
    if (start >= end || end.getTime() - start.getTime() > this.config.REPORT_DATA_RETENTION_DAYS * DAY_MS) {
      throw new DomainProblem(
        400,
        'range-invalid',
        'The time range is empty or exceeds the report retention',
      );
    }
    return { from: start, to: end };
  }

  async dmarcSummary(rawDomain: string, fromInput?: Date, toInput?: Date): Promise<DmarcSummary> {
    const domain = normalizeDomain(rawDomain);
    const { from, to } = this.range(fromInput, toInput);
    const { reports, rows } = await this.store.dmarcRows(domain, from, to);
    const summary: DmarcSummary = {
      domain,
      from: from.toISOString(),
      to: to.toISOString(),
      reports,
      messages: 0,
      dmarcPass: 0,
      dmarcFail: 0,
      quarantined: 0,
      rejected: 0,
      bySource: [],
      byDay: [],
    };
    const sources = new Map<string, DmarcSummary['bySource'][number]>();
    const days = new Map<string, DmarcSummary['byDay'][number]>();
    for (const row of rows) {
      const pass = row.dkim === 'pass' || row.spf === 'pass';
      summary.messages += row.count;
      if (pass) summary.dmarcPass += row.count;
      else summary.dmarcFail += row.count;
      if (row.disposition === 'quarantine') summary.quarantined += row.count;
      if (row.disposition === 'reject') summary.rejected += row.count;
      const source = sources.get(row.sourceIp) ?? {
        sourceIp: row.sourceIp,
        messages: 0,
        dmarcPass: 0,
        dmarcFail: 0,
      };
      source.messages += row.count;
      if (pass) source.dmarcPass += row.count;
      else source.dmarcFail += row.count;
      sources.set(row.sourceIp, source);
      const date = row.reportedAt.toISOString().slice(0, 10);
      const day = days.get(date) ?? { date, messages: 0, dmarcPass: 0 };
      day.messages += row.count;
      if (pass) day.dmarcPass += row.count;
      days.set(date, day);
    }
    summary.bySource = [...sources.values()].sort((a, b) => b.messages - a.messages).slice(0, TOP_SOURCES);
    summary.byDay = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
    return summary;
  }

  async tlsSummary(rawDomain: string, fromInput?: Date, toInput?: Date): Promise<TlsSummary> {
    const domain = normalizeDomain(rawDomain);
    const { from, to } = this.range(fromInput, toInput);
    const rows = await this.store.tlsRows(domain, from, to);
    const failures = new Map<string, number>();
    let successfulSessions = 0;
    let failedSessions = 0;
    for (const row of rows) {
      successfulSessions += row.successfulSessions;
      failedSessions += row.failedSessions;
      for (const failure of row.failures) {
        failures.set(failure.resultType, (failures.get(failure.resultType) ?? 0) + failure.sessions);
      }
    }
    return {
      domain,
      from: from.toISOString(),
      to: to.toISOString(),
      reports: rows.length,
      successfulSessions,
      failedSessions,
      failures: [...failures]
        .map(([resultType, sessions]) => ({ resultType, sessions }))
        .sort((a, b) => b.sessions - a.sessions),
    };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
