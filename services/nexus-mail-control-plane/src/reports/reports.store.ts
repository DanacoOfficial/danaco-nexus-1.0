// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/reports/reports.store.ts
// Responsibility:   Implements reports.store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { SQL_POOL, type SqlPool } from '../database/database.js';
import type { DmarcReport, TlsPolicyReport } from './formats.js';

const asDate = (value: unknown): Date => (value instanceof Date ? value : new Date(String(value)));

export interface DmarcRowView {
  reportedAt: Date;
  sourceIp: string;
  count: number;
  disposition: string;
  dkim: string;
  spf: string;
}

export interface TlsRowView {
  beginsAt: Date;
  successfulSessions: number;
  failedSessions: number;
  failures: { resultType: string; sessions: number }[];
}

/** Parsed aggregate reports and the record of periodic jobs. */
@Injectable()
export class ReportsStore {
  constructor(@Inject(SQL_POOL) private readonly db: SqlPool) {}

  /** Stores a report with its rows; false when the reporter already sent a report with this identifier. */
  async insertDmarc(report: DmarcReport, receivedAt: Date): Promise<boolean> {
    const known = await this.db.query(
      'SELECT 1 AS found FROM dmarc_reports WHERE reporter = $1 AND report_id = $2',
      [report.reporter, report.reportId],
    );
    if (known.rows.length > 0) return false;
    const inserted = await this.db.query<{ id: string | number }>(
      `INSERT INTO dmarc_reports (reporter, report_id, domain, begins_at, ends_at, policy, received_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        report.reporter,
        report.reportId,
        report.domain,
        report.beginsAt,
        report.endsAt,
        report.policy,
        receivedAt,
      ],
    );
    const reportPk = Number(inserted.rows[0]?.id);
    for (const row of report.rows) {
      await this.db.query(
        `INSERT INTO dmarc_report_rows (report_pk, source_ip, message_count, disposition, dkim_result, spf_result, header_from)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [reportPk, row.sourceIp, row.count, row.disposition, row.dkim, row.spf, row.headerFrom],
      );
    }
    return true;
  }

  async insertTls(report: TlsPolicyReport, receivedAt: Date): Promise<boolean> {
    const known = await this.db.query(
      'SELECT 1 AS found FROM tls_reports WHERE reporter = $1 AND report_id = $2 AND domain = $3',
      [report.reporter, report.reportId, report.domain],
    );
    if (known.rows.length > 0) return false;
    await this.db.query(
      `INSERT INTO tls_reports (reporter, report_id, domain, begins_at, ends_at, received_at, successful_sessions, failed_sessions, failures)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        report.reporter,
        report.reportId,
        report.domain,
        report.beginsAt,
        report.endsAt,
        receivedAt,
        report.successfulSessions,
        report.failedSessions,
        JSON.stringify(report.failures),
      ],
    );
    return true;
  }

  /** Rows of the domain's DMARC reports that began in the range, each with the begin time of its report. */
  async dmarcRows(domain: string, from: Date, to: Date): Promise<{ reports: number; rows: DmarcRowView[] }> {
    const reports = await this.db.query<{ id: string | number; begins_at: Date }>(
      'SELECT id, begins_at FROM dmarc_reports WHERE domain = $1 AND begins_at >= $2 AND begins_at < $3',
      [domain, from, to],
    );
    const rows: DmarcRowView[] = [];
    for (const report of reports.rows) {
      const found = await this.db.query<{
        source_ip: string;
        message_count: number;
        disposition: string;
        dkim_result: string;
        spf_result: string;
      }>(
        'SELECT source_ip, message_count, disposition, dkim_result, spf_result FROM dmarc_report_rows WHERE report_pk = $1',
        [Number(report.id)],
      );
      for (const row of found.rows) {
        rows.push({
          reportedAt: asDate(report.begins_at),
          sourceIp: row.source_ip,
          count: row.message_count,
          disposition: row.disposition,
          dkim: row.dkim_result,
          spf: row.spf_result,
        });
      }
    }
    return { reports: reports.rows.length, rows };
  }

  async tlsRows(domain: string, from: Date, to: Date): Promise<TlsRowView[]> {
    const { rows } = await this.db.query<{
      begins_at: Date;
      successful_sessions: number;
      failed_sessions: number;
      failures: { resultType: string; sessions: number }[] | string;
    }>(
      `SELECT begins_at, successful_sessions, failed_sessions, failures FROM tls_reports
       WHERE domain = $1 AND begins_at >= $2 AND begins_at < $3`,
      [domain, from, to],
    );
    return rows.map((row) => ({
      beginsAt: asDate(row.begins_at),
      successfulSessions: row.successful_sessions,
      failedSessions: row.failed_sessions,
      failures:
        typeof row.failures === 'string'
          ? (JSON.parse(row.failures) as TlsRowView['failures'])
          : row.failures,
    }));
  }

  /** Deletes reports received before the date together with their rows; returns the count of reports. */
  async purgeReceivedBefore(before: Date): Promise<number> {
    const old = await this.db.query<{ id: string | number }>(
      'SELECT id FROM dmarc_reports WHERE received_at < $1',
      [before],
    );
    for (const report of old.rows) {
      await this.db.query('DELETE FROM dmarc_report_rows WHERE report_pk = $1', [Number(report.id)]);
    }
    const dmarc = await this.db.query('DELETE FROM dmarc_reports WHERE received_at < $1', [before]);
    const tls = await this.db.query('DELETE FROM tls_reports WHERE received_at < $1', [before]);
    return Number(dmarc.rowCount) + Number(tls.rowCount);
  }

  async recordJob(job: string, finishedAt: Date, details: Record<string, unknown>): Promise<void> {
    await this.db.query(
      `INSERT INTO job_runs (job, finished_at, details) VALUES ($1, $2, $3)
       ON CONFLICT (job) DO UPDATE SET finished_at = EXCLUDED.finished_at, details = EXCLUDED.details`,
      [job, finishedAt, JSON.stringify(details)],
    );
  }

  async lastJob(job: string): Promise<{ finishedAt: Date; details: Record<string, unknown> } | null> {
    const { rows } = await this.db.query<{ finished_at: Date; details: Record<string, unknown> | string }>(
      'SELECT finished_at, details FROM job_runs WHERE job = $1',
      [job],
    );
    const row = rows[0];
    if (!row) return null;
    const details =
      typeof row.details === 'string' ? (JSON.parse(row.details) as Record<string, unknown>) : row.details;
    return { finishedAt: asDate(row.finished_at), details };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
