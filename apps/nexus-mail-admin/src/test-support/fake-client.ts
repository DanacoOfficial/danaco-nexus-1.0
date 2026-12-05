// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/test-support/fake-client.ts
// Responsibility:   Implements fake-client.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Mock, vi } from 'vitest';
import type { AdminApi } from '../client/admin-client';

export const ORG = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';

const DNS = {
  zoneFile: '@ IN TXT "nexus-mail-verification=abc"',
  records: [
    {
      purpose: 'ownership',
      required: true,
      record: { type: 'TXT', name: 'b.example.', ttl: 3600, text: 'nexus-mail-verification=abc' },
    },
    {
      purpose: 'mail-routing',
      required: true,
      record: { type: 'MX', name: 'b.example.', ttl: 3600, priority: 10, exchange: 'mail.example.com.' },
    },
    {
      purpose: 'dmarc',
      required: false,
      record: { type: 'TXT', name: '_dmarc.b.example.', ttl: 3600, text: 'v=DMARC1; p=none' },
    },
  ],
};

export type Overrides = { [Key in keyof AdminApi]?: ReturnType<typeof vi.fn> };
export type FakeClient = { [Key in keyof AdminApi]: Mock<AdminApi[Key]> };

/** A portal API double: every call answers with plausible data unless the test replaces it. */
export function fakeClient(overrides: Overrides = {}): FakeClient {
  return {
    me: vi.fn().mockResolvedValue([{ subject: 'me', organizationId: ORG, role: 'owner' }]),
    organizations: vi.fn().mockResolvedValue([{ id: ORG, name: 'Acme' }]),
    createOrganization: vi.fn((name: string) => Promise.resolve({ id: 'new-org', name })),
    domains: vi.fn().mockResolvedValue([
      { name: 'a.example', organizationId: ORG, verified: true },
      { name: 'b.example', organizationId: ORG, verified: false },
    ]),
    addDomain: vi.fn().mockResolvedValue({ name: 'c.example', organizationId: ORG, verified: false }),
    domainDns: vi.fn().mockResolvedValue(DNS),
    verifyDomain: vi.fn().mockResolvedValue({
      domain: 'b.example',
      ready: false,
      checks: [
        {
          name: 'b.example.',
          type: 'TXT',
          purpose: 'ownership',
          required: true,
          status: 'missing',
          detail: 'record not published',
        },
      ],
    }),
    removeDomain: vi.fn().mockResolvedValue(undefined),
    rotateDkim: vi.fn().mockResolvedValue({ name: 'b.example', organizationId: ORG, verified: true }),
    dmarcReport: vi.fn().mockResolvedValue({
      domain: 'a.example',
      from: '2026-09-01T00:00:00Z',
      to: '2026-09-30T00:00:00Z',
      reports: 3,
      messages: 100,
      dmarcPass: 90,
      dmarcFail: 10,
      quarantined: 4,
      rejected: 1,
      bySource: [{ sourceIp: '192.0.2.1', messages: 100, dmarcPass: 90, dmarcFail: 10 }],
      byDay: [
        { date: '2026-09-28', messages: 40, dmarcPass: 38 },
        { date: '2026-09-29', messages: 60, dmarcPass: 52 },
      ],
    }),
    tlsReport: vi.fn().mockResolvedValue({
      domain: 'a.example',
      from: '2026-09-01T00:00:00Z',
      to: '2026-09-30T00:00:00Z',
      reports: 2,
      successfulSessions: 500,
      failedSessions: 3,
      failures: [{ resultType: 'certificate-expired', sessions: 3 }],
    }),
    users: vi.fn().mockResolvedValue([
      {
        id: 'u1',
        email: 'a@example.com',
        displayName: 'Anna',
        status: 'active',
        mailboxes: [{ id: 'm1', address: 'a@a.example' }],
      },
      { id: 'u2', email: 'b@example.com', displayName: 'Ben', status: 'disabled', mailboxes: [] },
      { id: 'u3', email: null, displayName: null, status: 'deleted', mailboxes: [] },
    ]),
    admins: vi.fn().mockResolvedValue([{ subject: 'helper', organizationId: ORG, role: 'helpdesk' }]),
    grant: vi.fn().mockResolvedValue(undefined),
    revoke: vi.fn().mockResolvedValue(undefined),
    audit: vi.fn().mockResolvedValue([
      {
        id: '2',
        at: '2026-09-30T09:00:00.000Z',
        actor: 'helper',
        role: 'helpdesk',
        operation: 'domains.write',
        target: 'x.example',
        outcome: 'denied',
        reason: 'operation',
      },
      {
        id: '1',
        at: '2026-09-29T08:00:00.000Z',
        actor: 'me',
        role: 'owner',
        operation: 'domains.read',
        target: null,
        outcome: 'allowed',
      },
    ]),
    platformAudit: vi.fn().mockResolvedValue([
      {
        id: 9,
        at: '2026-09-30T04:00:00.000Z',
        actor: 'job:retention',
        action: 'retention.run',
        target: 'all',
      },
      {
        id: 8,
        at: '2026-09-29T04:00:00.000Z',
        actor: 'job:probation',
        action: 'probation.end',
        target: 'm1',
      },
    ]),
    securityEvents: vi.fn().mockResolvedValue([
      {
        at: '2026-09-30T05:10:00.000Z',
        event: 'auth.failed',
        remoteIp: '192.0.2.41',
        account: 'anna@nexus.mail.pl',
        protocol: 'imap',
        details: { attempt: 3 },
      },
      {
        at: '2026-09-30T05:00:00.000Z',
        event: 'auth.too-many-attempts',
        remoteIp: '198.51.100.7',
        account: null,
        protocol: null,
        details: {},
      },
    ]),
    groups: vi.fn().mockResolvedValue([{ id: 'l1', address: 'team@a.example', recipients: ['a@a.example'] }]),
    createGroup: vi.fn().mockResolvedValue({}),
    setGroupMembers: vi.fn().mockResolvedValue({}),
    deleteGroup: vi.fn().mockResolvedValue(undefined),
    mailboxes: vi.fn().mockResolvedValue([
      {
        id: 'm1',
        address: 'a@a.example',
        usedBytes: 1024 ** 3,
        suspended: false,
        legalHold: false,
        aliases: ['info@a.example'],
      },
      {
        id: 'm2',
        address: 'b@a.example',
        usedBytes: 0,
        suspended: true,
        legalHold: true,
        aliases: [],
      },
    ]),
    deleteMailbox: vi.fn().mockResolvedValue(undefined),
    setAliases: vi.fn().mockResolvedValue({}),
    setSuspended: vi.fn().mockResolvedValue({}),
    setLegalHold: vi.fn().mockResolvedValue({}),
    retention: vi.fn().mockResolvedValue({ retentionDays: null }),
    setRetention: vi.fn((_org: string, days: number | null) => Promise.resolve({ retentionDays: days })),
    overview: vi.fn().mockResolvedValue({
      domains: { total: 2, verified: 1 },
      users: { total: 3, disabled: 1 },
      retention: { retentionDays: 30 },
      deniedLast24h: 2,
      services: { controlPlane: 'up', home: 'down' },
    }),
    quarantine: vi.fn().mockResolvedValue({
      messages: [
        {
          id: 'e1',
          mailboxId: 'm1',
          mailbox: 'a@a.example',
          from: 'spam@bad.example',
          subject: 'Win',
          receivedAt: '2026-09-30T10:00:00Z',
          spamScore: 8.2,
        },
      ],
      failed: 1,
    }),
    releaseQuarantined: vi.fn().mockResolvedValue(undefined),
    deleteQuarantined: vi.fn().mockResolvedValue(undefined),
    sharedMailboxes: vi.fn().mockResolvedValue([
      {
        id: 's1',
        address: 'biuro@a.example',
        domain: 'a.example',
        legalHold: false,
        members: [{ mailboxId: 'm1', address: 'a@a.example', rights: 'read' }],
      },
    ]),
    createSharedMailbox: vi.fn().mockResolvedValue({}),
    grantSharedMailbox: vi.fn().mockResolvedValue({}),
    revokeSharedMailbox: vi.fn().mockResolvedValue(undefined),
    deleteSharedMailbox: vi.fn().mockResolvedValue(undefined),
    trace: vi.fn().mockResolvedValue([
      {
        at: '2026-09-30T10:00:05.000Z',
        event: 'delivered',
        queueId: 'q1',
        messageId: '<m1@example>',
        sender: 'ext@other.example',
        recipient: 'ewa@a.example',
        status: '250 OK',
      },
      {
        at: '2026-09-30T10:00:00.000Z',
        event: 'received',
        queueId: 'q1',
        messageId: '<m1@example>',
        sender: 'ext@other.example',
        recipient: 'ewa@a.example',
        status: null,
      },
    ]),
    platformMonitoring: vi.fn().mockResolvedValue({
      checkedAt: '2026-09-30T10:00:00.000Z',
      database: 'ok',
      mailServer: { ok: true, latencyMs: 12.4 },
      queue: { total: 5, deferred: 2, oldestAgeSeconds: 7200 },
      certificates: [
        { target: 'mail.example.com:443', notAfter: '2026-12-01T00:00:00Z', daysLeft: 60, error: false },
        { target: 'mail.example.com:993', notAfter: null, daysLeft: null, error: true },
      ],
      reports: { lastCollectedAt: '2026-09-30T03:00:00.000Z', failedMailboxes: 1 },
    }),
    queue: vi.fn().mockResolvedValue([
      {
        id: 'q1',
        returnPath: 'a@a.example',
        size: 20_480,
        createdAt: '2026-09-30T09:00:00.000Z',
        nextRetry: '2026-09-30T10:30:00.000Z',
        recipients: ['x@other.example'],
      },
    ]),
    cancelQueued: vi.fn().mockResolvedValue(undefined),
    platformAdmins: vi.fn().mockResolvedValue([{ subject: 'ops', organizationId: null, role: 'admin' }]),
    grantPlatform: vi.fn().mockResolvedValue(undefined),
    revokePlatform: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as FakeClient;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
