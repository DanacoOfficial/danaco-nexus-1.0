// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/lib/security-events.ts
// Responsibility:   Implements security-events.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { SecurityEvent } from '../client/admin-client';
import type { MessageKey } from '../i18n/messages';

/** Periods the security log can be read for, in days; the server keeps the log for its retention period. */
export const SECURITY_PERIODS = [1, 7, 30] as const;
export type SecurityPeriod = (typeof SECURITY_PERIODS)[number];

const DAY_MS = 86_400_000;

/** Start of a period counted back from `now`, as the ISO time the API takes. */
export function periodStart(days: SecurityPeriod, now: Date): string {
  return new Date(now.getTime() - days * DAY_MS).toISOString();
}

/** Message key naming an event; the three events the mail server records have their own, the rest share one. */
export function eventLabelKey(event: string): MessageKey {
  switch (event) {
    case 'auth.failed':
      return 'securityEventFailed';
    case 'auth.too-many-attempts':
      return 'securityEventBlocked';
    case 'auth.error':
      return 'securityEventError';
    default:
      return 'securityEventOther';
  }
}

export interface SecurityFilters {
  account: string;
  /** Part of the event's name as shown in the table. */
  event: string;
}

export const NO_SECURITY_FILTERS: SecurityFilters = { account: '', event: '' };

const has = (value: string | null, part: string) =>
  part.trim() === '' || (value ?? '').toLowerCase().includes(part.trim().toLowerCase());

export function filterSecurityEvents(
  events: readonly SecurityEvent[],
  filters: SecurityFilters,
  label: (event: string) => string,
): SecurityEvent[] {
  return events.filter(
    (entry) => has(entry.account, filters.account) && has(label(entry.event), filters.event),
  );
}

export const securityEventRows = (
  events: readonly SecurityEvent[],
  label: (event: string) => string,
): string[][] =>
  events.map((entry) => [
    entry.at,
    label(entry.event),
    entry.event,
    entry.account ?? '',
    entry.remoteIp ?? '',
    entry.protocol ?? '',
    Object.keys(entry.details).length > 0 ? JSON.stringify(entry.details) : '',
  ]);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
