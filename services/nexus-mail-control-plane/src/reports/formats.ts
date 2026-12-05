// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/reports/formats.ts
// Responsibility:   Implements formats.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { z } from 'zod';
import { childrenNamed, parseXml, ReportParseError, textAt } from './xml.js';

export interface DmarcRow {
  sourceIp: string;
  count: number;
  disposition: 'none' | 'quarantine' | 'reject';
  dkim: 'pass' | 'fail';
  spf: 'pass' | 'fail';
  headerFrom: string;
}

export interface DmarcReport {
  reporter: string;
  reportId: string;
  domain: string;
  beginsAt: Date;
  endsAt: Date;
  policy: string | null;
  rows: DmarcRow[];
}

const MAX_ROWS = 100_000;
const MAX_FIELD = 255;

function required(value: string | null, what: string): string {
  if (value === null) throw new ReportParseError(`DMARC report has no ${what}`);
  return value.slice(0, MAX_FIELD);
}

function epoch(value: string | null, what: string): Date {
  const seconds = Number(required(value, what));
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 4_102_444_800) {
    throw new ReportParseError(`DMARC report has an invalid ${what}`);
  }
  return new Date(seconds * 1000);
}

/** Only an explicit `pass` counts as a pass; absent or unusual results (`none`, `neutral`) are failures. */
function result(value: string | null): 'pass' | 'fail' {
  return value?.toLowerCase() === 'pass' ? 'pass' : 'fail';
}

function disposition(value: string | null): DmarcRow['disposition'] {
  const lowered = value?.toLowerCase();
  return lowered === 'quarantine' || lowered === 'reject' ? lowered : 'none';
}

/** Aggregate report of RFC 7489 appendix C as a flat record set; the root element must be `feedback`. */
export function parseDmarcReport(xml: string): DmarcReport {
  const root = parseXml(xml);
  if (root.name.toLowerCase() !== 'feedback') throw new ReportParseError('XML is not a DMARC report');
  const rows: DmarcRow[] = [];
  for (const record of childrenNamed(root, 'record')) {
    if (rows.length >= MAX_ROWS) throw new ReportParseError('DMARC report has too many rows');
    const count = Number(textAt(record, 'row', 'count'));
    if (!Number.isInteger(count) || count < 0 || count > 2_000_000_000) {
      throw new ReportParseError('DMARC report has an invalid message count');
    }
    rows.push({
      sourceIp: required(textAt(record, 'row', 'source_ip'), 'source address'),
      count,
      disposition: disposition(textAt(record, 'row', 'policy_evaluated', 'disposition')),
      dkim: result(textAt(record, 'row', 'policy_evaluated', 'dkim')),
      spf: result(textAt(record, 'row', 'policy_evaluated', 'spf')),
      headerFrom: (textAt(record, 'identifiers', 'header_from') ?? '').toLowerCase().slice(0, MAX_FIELD),
    });
  }
  return {
    reporter: required(textAt(root, 'report_metadata', 'org_name'), 'reporter'),
    reportId: required(textAt(root, 'report_metadata', 'report_id'), 'report identifier'),
    domain: required(textAt(root, 'policy_published', 'domain'), 'published domain').toLowerCase(),
    beginsAt: epoch(textAt(root, 'report_metadata', 'date_range', 'begin'), 'start time'),
    endsAt: epoch(textAt(root, 'report_metadata', 'date_range', 'end'), 'end time'),
    policy: textAt(root, 'policy_published', 'p')?.toLowerCase().slice(0, 32) ?? null,
    rows,
  };
}

export interface TlsPolicyReport {
  reporter: string;
  reportId: string;
  domain: string;
  beginsAt: Date;
  endsAt: Date;
  successfulSessions: number;
  failedSessions: number;
  failures: { resultType: string; sessions: number }[];
}

const Count = z.number().int().min(0).max(2_000_000_000);

const TlsReportSchema = z.object({
  'organization-name': z.string().min(1).max(MAX_FIELD),
  'report-id': z.string().min(1).max(MAX_FIELD),
  'date-range': z.object({ 'start-datetime': z.iso.datetime(), 'end-datetime': z.iso.datetime() }),
  policies: z
    .array(
      z.object({
        policy: z.object({ 'policy-domain': z.string().min(1).max(MAX_FIELD) }),
        summary: z
          .object({
            'total-successful-session-count': Count.default(0),
            'total-failure-session-count': Count.default(0),
          })
          .default({ 'total-successful-session-count': 0, 'total-failure-session-count': 0 }),
        'failure-details': z
          .array(
            z.object({
              'result-type': z.string().min(1).max(64),
              'failed-session-count': Count.default(0),
            }),
          )
          .max(1000)
          .default([]),
      }),
    )
    .max(1000),
});

/** SMTP TLS report of RFC 8460: one record per published policy (domain) of the report. */
export function parseTlsReport(json: string): TlsPolicyReport[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new ReportParseError('TLS report is not JSON');
  }
  const parsed = TlsReportSchema.safeParse(data);
  if (!parsed.success) throw new ReportParseError('JSON is not a TLS report');
  const report = parsed.data;
  const range = report['date-range'];
  return report.policies.map((entry) => {
    const totals = new Map<string, number>();
    for (const detail of entry['failure-details']) {
      const type = detail['result-type'];
      totals.set(type, (totals.get(type) ?? 0) + detail['failed-session-count']);
    }
    return {
      reporter: report['organization-name'],
      reportId: report['report-id'],
      domain: entry.policy['policy-domain'].toLowerCase(),
      beginsAt: new Date(range['start-datetime']),
      endsAt: new Date(range['end-datetime']),
      successfulSessions: entry.summary['total-successful-session-count'],
      failedSessions: entry.summary['total-failure-session-count'],
      failures: [...totals].map(([resultType, sessions]) => ({ resultType, sessions })),
    };
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
