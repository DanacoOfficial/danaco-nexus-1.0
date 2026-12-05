// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-rbac/src/rbac.test.ts
// Responsibility:   Implements rbac.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  type Actor,
  authorize,
  authorizeGrant,
  isRole,
  MATRIX,
  OPERATIONS,
  type Operation,
  ROLES,
  type Role,
} from './rbac.js';

const actor = (role: Role, organizationId: string | null = 'org-a', subject = `${role}-1`): Actor => ({
  subject,
  role,
  organizationId,
});

/** The expected matrix written out independently, so a change to MATRIX must be deliberate. */
const EXPECTED: Record<Role, Operation[]> = {
  owner: [...OPERATIONS],
  admin: OPERATIONS.filter((operation) => operation !== 'admins.manage'),
  helpdesk: [
    'users.read',
    'users.lock',
    'mailboxes.read',
    'domains.read',
    'quarantine.read',
    'quarantine.release',
    'trace.read',
    'monitoring.read',
    'queue.read',
    'reports.read',
  ],
  auditor: [
    'users.read',
    'domains.read',
    'mailboxes.read',
    'quarantine.read',
    'policies.read',
    'trace.read',
    'audit.read',
    'monitoring.read',
    'queue.read',
    'reports.read',
  ],
};

describe('authorize — every role against every operation', () => {
  for (const role of ROLES) {
    for (const operation of OPERATIONS) {
      const expected = EXPECTED[role].includes(operation);
      it(`${role} ${expected ? 'may' : 'may not'} ${operation}`, () => {
        expect(authorize(actor(role), operation, 'org-a')).toEqual(
          expected ? { allowed: true } : { allowed: false, reason: 'operation' },
        );
      });
    }
  }

  it('matches the documented matrix exactly', () => {
    for (const role of ROLES) expect([...MATRIX[role]].sort()).toEqual([...EXPECTED[role]].sort());
  });
});

describe('authorize — quarantine', () => {
  it('lets helpdesk release but only owners and admins delete quarantined mail', () => {
    expect(authorize(actor('helpdesk'), 'quarantine.release', 'org-a')).toEqual({ allowed: true });
    expect(authorize(actor('helpdesk'), 'quarantine.write', 'org-a')).toEqual({
      allowed: false,
      reason: 'operation',
    });
    expect(authorize(actor('auditor'), 'quarantine.release', 'org-a')).toEqual({
      allowed: false,
      reason: 'operation',
    });
    for (const role of ['owner', 'admin'] as const)
      expect(authorize(actor(role), 'quarantine.write', 'org-a')).toEqual({ allowed: true });
  });
});

describe('authorize — operations of the whole installation', () => {
  it('lets only platform roles read or cancel the mail queue', () => {
    expect(authorize(actor('admin', null), 'queue.write', null)).toEqual({ allowed: true });
    expect(authorize(actor('auditor', null), 'queue.read', null)).toEqual({ allowed: true });
    expect(authorize(actor('auditor', null), 'queue.write', null)).toEqual({
      allowed: false,
      reason: 'operation',
    });
    for (const role of ROLES) {
      const expected = MATRIX[role].has('queue.read') ? 'organization' : 'operation';
      expect(authorize(actor(role, 'org-a'), 'queue.read', null)).toEqual({
        allowed: false,
        reason: expected,
      });
    }
  });

  it('counts the operations the documentation states and no longer lists those of Nexus Home', () => {
    expect(OPERATIONS).toHaveLength(22);
    expect(OPERATIONS).not.toContain('users.reset-mfa');
    expect(OPERATIONS).not.toContain('users.write');
  });
});

describe('authorize — organization boundary', () => {
  it('keeps organization administrators inside their organization', () => {
    for (const role of ROLES)
      for (const operation of MATRIX[role]) {
        expect(authorize(actor(role, 'org-a'), operation, 'org-b')).toEqual({
          allowed: false,
          reason: 'organization',
        });
        expect(authorize(actor(role, 'org-a'), operation, null)).toEqual({
          allowed: false,
          reason: 'organization',
        });
      }
  });

  it('lets platform operators act across organizations within their role', () => {
    expect(authorize(actor('admin', null), 'domains.write', 'org-b')).toEqual({ allowed: true });
    expect(authorize(actor('auditor', null), 'domains.write', 'org-b')).toEqual({
      allowed: false,
      reason: 'operation',
    });
  });
});

describe('authorizeGrant — no privilege escalation', () => {
  it('lets owners grant any role up to their own to someone else', () => {
    for (const granted of ROLES)
      expect(authorizeGrant(actor('owner'), { subject: 'u2', organizationId: 'org-a' }, granted)).toEqual({
        allowed: true,
      });
  });

  it('refuses every grant by roles without admins.manage', () => {
    for (const role of ['admin', 'helpdesk', 'auditor'] as const)
      for (const granted of ROLES)
        expect(authorizeGrant(actor(role), { subject: 'u2', organizationId: 'org-a' }, granted)).toEqual({
          allowed: false,
          reason: 'operation',
        });
  });

  it('refuses self-changes, other organizations and grants above the actor', () => {
    const owner = actor('owner');
    expect(authorizeGrant(owner, { subject: owner.subject, organizationId: 'org-a' }, 'auditor')).toEqual({
      allowed: false,
      reason: 'self',
    });
    expect(authorizeGrant(owner, { subject: 'u2', organizationId: 'org-b' }, 'auditor')).toEqual({
      allowed: false,
      reason: 'organization',
    });
  });

  it('never lets a grant exceed the granting role', () => {
    // Should admins ever get admins.manage, they must still be capped at their own rank.
    const original = MATRIX.admin;
    MATRIX.admin = new Set([...original, 'admins.manage']);
    try {
      expect(authorizeGrant(actor('admin'), { subject: 'u2', organizationId: 'org-a' }, 'owner')).toEqual({
        allowed: false,
        reason: 'escalation',
      });
      expect(authorizeGrant(actor('admin'), { subject: 'u2', organizationId: 'org-a' }, 'admin')).toEqual({
        allowed: true,
      });
    } finally {
      MATRIX.admin = original;
    }
  });
});

describe('isRole', () => {
  it('accepts the four roles only', () => {
    expect(ROLES.every(isRole)).toBe(true);
    expect(isRole('root')).toBe(false);
    expect(isRole(1)).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
