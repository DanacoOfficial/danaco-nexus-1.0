// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/lib/audit-filter.ts
// Responsibility:   Implements audit-filter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { AuditRecord, ServiceAuditEntry } from '../client/admin-client';

export interface AuditFilters {
  outcome: AuditRecord['outcome'] | '';
  actor: string;
  operation: string;
  /** Inclusive local dates as typed in a date field (`YYYY-MM-DD`), or empty. */
  from: string;
  to: string;
}

export const NO_FILTERS: AuditFilters = { outcome: '', actor: '', operation: '', from: '', to: '' };

const DAY_MS = 86_400_000;

function within(at: string, from: string, to: string): boolean {
  const time = Date.parse(at);
  if (from && time < Date.parse(`${from}T00:00:00`)) return false;
  if (to && time >= Date.parse(`${to}T00:00:00`) + DAY_MS) return false;
  return true;
}

const has = (value: string | null, part: string) =>
  part.trim() === '' || (value ?? '').toLowerCase().includes(part.trim().toLowerCase());

export function filterAudit(records: readonly AuditRecord[], filters: AuditFilters): AuditRecord[] {
  return records.filter(
    (record) =>
      (filters.outcome === '' || record.outcome === filters.outcome) &&
      has(record.actor, filters.actor) &&
      has(record.operation, filters.operation) &&
      within(record.at, filters.from, filters.to),
  );
}

export function filterServiceAudit(
  entries: readonly ServiceAuditEntry[],
  filters: Pick<AuditFilters, 'actor' | 'operation' | 'from' | 'to'>,
): ServiceAuditEntry[] {
  return entries.filter(
    (entry) =>
      has(entry.actor, filters.actor) &&
      has(entry.action, filters.operation) &&
      within(entry.at, filters.from, filters.to),
  );
}

export const auditRows = (records: readonly AuditRecord[]): string[][] =>
  records.map((record) => [
    record.at,
    record.actor,
    record.role ?? '',
    record.operation,
    record.target ?? '',
    record.outcome,
    record.reason ?? '',
  ]);

export const serviceAuditRows = (entries: readonly ServiceAuditEntry[]): string[][] =>
  entries.map((entry) => [entry.at, entry.actor, entry.action, entry.target]);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
