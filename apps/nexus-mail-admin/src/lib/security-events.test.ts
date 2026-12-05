// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/lib/security-events.test.ts
// Responsibility:   Implements security-events.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import type { SecurityEvent } from '../client/admin-client';
import {
  eventLabelKey,
  filterSecurityEvents,
  NO_SECURITY_FILTERS,
  periodStart,
  securityEventRows,
} from './security-events';

const events: SecurityEvent[] = [
  {
    at: '2026-09-30T05:10:00.000Z',
    event: 'auth.failed',
    remoteIp: '192.0.2.41',
    account: 'Anna@nexus.mail.pl',
    protocol: 'imap',
    details: { attempt: 3 },
  },
  {
    at: '2026-09-30T05:00:00.000Z',
    event: 'security.ban',
    remoteIp: null,
    account: null,
    protocol: null,
    details: {},
  },
];
const label = (event: string) => (event === 'auth.failed' ? 'Nieudane logowanie' : 'Inne zdarzenie');

describe('periodStart', () => {
  it('counts whole days back from the given moment', () => {
    expect(periodStart(1, new Date('2026-10-12T10:00:00.000Z'))).toBe('2026-10-11T10:00:00.000Z');
    expect(periodStart(30, new Date('2026-10-12T10:00:00.000Z'))).toBe('2026-09-12T10:00:00.000Z');
  });
});

describe('eventLabelKey', () => {
  it('names the three recorded events and groups the rest', () => {
    expect(eventLabelKey('auth.failed')).toBe('securityEventFailed');
    expect(eventLabelKey('auth.too-many-attempts')).toBe('securityEventBlocked');
    expect(eventLabelKey('auth.error')).toBe('securityEventError');
    expect(eventLabelKey('security.ban')).toBe('securityEventOther');
  });
});

describe('filterSecurityEvents', () => {
  it('keeps everything without filters', () => {
    expect(filterSecurityEvents(events, NO_SECURITY_FILTERS, label)).toHaveLength(2);
  });

  it('matches a part of the account without regard to letter case, and never an event without an account', () => {
    expect(filterSecurityEvents(events, { account: 'anna', event: '' }, label)).toEqual([events[0]]);
  });

  it('matches a part of the event name as shown', () => {
    expect(filterSecurityEvents(events, { account: '', event: 'inne' }, label)).toEqual([events[1]]);
  });
});

describe('securityEventRows', () => {
  it('writes the shown name of the event, its type and the details as JSON, empty cells for missing values', () => {
    expect(securityEventRows(events, label)).toEqual([
      [
        '2026-09-30T05:10:00.000Z',
        'Nieudane logowanie',
        'auth.failed',
        'Anna@nexus.mail.pl',
        '192.0.2.41',
        'imap',
        '{"attempt":3}',
      ],
      ['2026-09-30T05:00:00.000Z', 'Inne zdarzenie', 'security.ban', '', '', '', ''],
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
