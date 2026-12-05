// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-dns-zone/src/verify.ts
// Responsibility:   Implements verify.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { DnsRecord, ZoneRecord } from './records.js';
import { OWNERSHIP_RECORD_PREFIX } from './records.js';
import type { DnsServerAddress } from './wire.js';
import { queryDns } from './wire.js';

export type RecordStatus = 'ok' | 'missing' | 'mismatch' | 'error';

export interface RecordCheck {
  expected: ZoneRecord;
  status: RecordStatus;
  found: DnsRecord[];
  detail: string;
}

export type DnsQuery = (name: string, type: DnsRecord['type']) => Promise<DnsRecord[]>;

function lower(value: string): string {
  return value.toLowerCase();
}

/** Compares record data, ignoring TTL and letter case of host names. */
export function sameData(expected: DnsRecord, actual: DnsRecord): boolean {
  if (expected.type !== actual.type) return false;
  switch (expected.type) {
    case 'A':
    case 'AAAA':
      return actual.type === expected.type && actual.address === expected.address;
    case 'CNAME':
      return actual.type === 'CNAME' && lower(actual.target) === lower(expected.target);
    case 'MX':
      return (
        actual.type === 'MX' &&
        actual.priority === expected.priority &&
        lower(actual.exchange) === lower(expected.exchange)
      );
    case 'TXT':
      return actual.type === 'TXT' && normalizeTxt(actual.text) === normalizeTxt(expected.text);
    case 'SRV':
      return (
        actual.type === 'SRV' &&
        actual.port === expected.port &&
        actual.priority === expected.priority &&
        actual.weight === expected.weight &&
        lower(actual.target) === lower(expected.target)
      );
    case 'CAA':
      return actual.type === 'CAA' && actual.tag === expected.tag && actual.value === expected.value;
    case 'TLSA':
      return (
        actual.type === 'TLSA' &&
        actual.usage === expected.usage &&
        actual.selector === expected.selector &&
        actual.matchingType === expected.matchingType &&
        lower(actual.certificateHex) === lower(expected.certificateHex)
      );
  }
}

/** TXT tag lists are compared after collapsing whitespace around separators (`v=spf1  mx` equals `v=spf1 mx`). */
function normalizeTxt(text: string): string {
  return text
    .replace(/\s*;\s*/g, ';')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Singleton TXT records whose competing copies break the mechanism (RFC 7208 §4.5, RFC 7489 §6.6.3). */
function singletonPrefix(record: DnsRecord): string | null {
  if (record.type !== 'TXT') return null;
  for (const prefix of ['v=spf1', 'v=DMARC1', 'v=STSv1', 'v=TLSRPTv1', 'v=BIMI1']) {
    if (record.text.startsWith(prefix)) return prefix;
  }
  return null;
}

export async function checkRecord(expected: ZoneRecord, query: DnsQuery): Promise<RecordCheck> {
  let found: DnsRecord[];
  try {
    found = await query(expected.record.name, expected.record.type);
  } catch (error) {
    return {
      expected,
      status: 'error',
      found: [],
      detail: error instanceof Error ? error.message : String(error),
    };
  }
  const prefix = singletonPrefix(expected.record);
  const relevant =
    prefix !== null
      ? found.filter((record) => record.type === 'TXT' && record.text.startsWith(prefix))
      : expected.record.type === 'TXT' && expected.record.text.startsWith(OWNERSHIP_RECORD_PREFIX)
        ? found.filter((record) => record.type === 'TXT' && record.text.startsWith(OWNERSHIP_RECORD_PREFIX))
        : found;
  if (relevant.some((record) => sameData(expected.record, record))) {
    if (prefix !== null && relevant.length > 1) {
      return {
        expected,
        status: 'mismatch',
        found: relevant,
        detail: `more than one ${prefix} record published`,
      };
    }
    return { expected, status: 'ok', found: relevant, detail: '' };
  }
  if (relevant.length === 0) return { expected, status: 'missing', found, detail: 'record not published' };
  return { expected, status: 'mismatch', found: relevant, detail: 'published value differs' };
}

/** Checks every expected record; the domain is ready when every required record has status `ok`. */
export async function verifyZone(
  expected: readonly ZoneRecord[],
  query: DnsQuery,
): Promise<{ ready: boolean; checks: RecordCheck[] }> {
  const checks = await Promise.all(expected.map((record) => checkRecord(record, query)));
  const ready = checks.every((check) => !check.expected.required || check.status === 'ok');
  return { ready, checks };
}

export function serverQuery(server: DnsServerAddress, timeoutMs?: number): DnsQuery {
  return (name, type) => queryDns(server, name, type, timeoutMs);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
