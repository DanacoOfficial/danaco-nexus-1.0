// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/stores.test.ts
// Responsibility:   Implements stores.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { migrate } from './database.js';
import { AuditStore, RoleStore } from './stores.js';
import { memoryDatabase } from './test-support/database.js';

describe('migrate', () => {
  it('applies each migration once', async () => {
    const db = await memoryDatabase();
    expect(await migrate(db)).toEqual([]);
  });
});

describe('RoleStore', () => {
  it('grants, replaces, lists and revokes roles per organization', async () => {
    const roles = new RoleStore(await memoryDatabase());
    await roles.grant({ subject: 'u1', organizationId: 'org-a', role: 'helpdesk' }, 'owner-1');
    await roles.grant({ subject: 'u1', organizationId: 'org-a', role: 'admin' }, 'owner-1');
    await roles.grant({ subject: 'u1', organizationId: 'org-b', role: 'auditor' }, 'owner-1');
    await roles.grant({ subject: 'u2', organizationId: 'org-a', role: 'auditor' }, null);
    expect(await roles.rolesOf('u1')).toEqual([
      { subject: 'u1', organizationId: 'org-a', role: 'admin' },
      { subject: 'u1', organizationId: 'org-b', role: 'auditor' },
    ]);
    expect((await roles.members('org-a')).map((entry) => `${entry.subject}:${entry.role}`)).toEqual([
      'u1:admin',
      'u2:auditor',
    ]);
    expect(await roles.revoke('u1', 'org-b')).toBe(true);
    expect(await roles.revoke('u1', 'org-b')).toBe(false);
    expect(await roles.rolesOf('u1')).toHaveLength(1);
  });

  it('chooses the platform role over organization roles and nothing for strangers', async () => {
    const roles = new RoleStore(await memoryDatabase());
    await roles.grant({ subject: 'op', organizationId: null, role: 'auditor' }, null);
    await roles.grant({ subject: 'op', organizationId: 'org-a', role: 'owner' }, null);
    await roles.grant({ subject: 'local', organizationId: 'org-a', role: 'helpdesk' }, null);
    expect(await roles.actorFor('op', 'org-a')).toEqual({
      subject: 'op',
      role: 'auditor',
      organizationId: null,
    });
    expect(await roles.actorFor('local', 'org-a')).toEqual({
      subject: 'local',
      role: 'helpdesk',
      organizationId: 'org-a',
    });
    expect(await roles.actorFor('local', 'org-b')).toBeNull();
    expect(await roles.actorFor('stranger', 'org-a')).toBeNull();
    expect((await roles.members(null)).map((entry) => entry.subject)).toEqual(['op']);
  });

  it('makes a platform administrator of Accounts the platform owner once', async () => {
    const roles = new RoleStore(await memoryDatabase());
    await roles.bootstrapPlatformOwner('root');
    await roles.bootstrapPlatformOwner('root');
    expect(await roles.rolesOf('root')).toEqual([{ subject: 'root', organizationId: null, role: 'owner' }]);
  });

  it('treats an unreported count of deleted rows as nothing revoked', async () => {
    const roles = new RoleStore({ query: () => Promise.resolve({ rows: [] as never[], rowCount: null }) });
    expect(await roles.revoke('u1', 'org-a')).toBe(false);
  });

  it('ignores rows with an unknown role', async () => {
    const db = await memoryDatabase();
    const roles = new RoleStore({
      query: (text, values) =>
        text.startsWith('SELECT organization_id, role')
          ? Promise.resolve({ rows: [{ organization_id: null, role: 'root' }] as never[], rowCount: 1 })
          : text.startsWith('SELECT subject, role')
            ? Promise.resolve({ rows: [{ subject: 'x', role: 'root' }] as never[], rowCount: 1 })
            : db.query(text, values),
    });
    expect(await roles.rolesOf('x')).toEqual([]);
    expect(await roles.members('org-a')).toEqual([]);
  });
});

describe('AuditStore', () => {
  it('records allowed, denied and failed operations and lists them newest first', async () => {
    const audit = new AuditStore(await memoryDatabase());
    await audit.record({
      actor: 'u1',
      role: 'admin',
      operation: 'domains.write',
      organizationId: 'org-a',
      target: 'example.com',
      outcome: 'allowed',
    });
    await audit.record({
      actor: 'u2',
      role: 'helpdesk',
      operation: 'policies.write',
      organizationId: 'org-a',
      target: null,
      outcome: 'denied',
      reason: 'operation',
    });
    await audit.record({
      actor: 'u3',
      role: null,
      operation: 'users.read',
      organizationId: 'org-b',
      target: null,
      outcome: 'denied',
      reason: 'no-role',
    });
    const orgA = await audit.list('org-a', 10);
    expect(orgA.map((entry) => entry.outcome)).toEqual(['denied', 'allowed']);
    expect(orgA[0]).toMatchObject({ actor: 'u2', role: 'helpdesk', reason: 'operation', target: null });
    expect(orgA[1]).not.toHaveProperty('reason');
    expect(typeof orgA[0]?.at).toBe('string');
    const all = await audit.list(null, 2);
    expect(all).toHaveLength(2);
    expect(all[0]).toMatchObject({ actor: 'u3', role: null });
  });

  it('counts the refusals of an organization since a moment', async () => {
    const db = await memoryDatabase();
    const audit = new AuditStore(db);
    const denied = (organizationId: string) =>
      audit.record({
        actor: 'u1',
        role: 'helpdesk',
        operation: 'policies.write',
        organizationId,
        target: null,
        outcome: 'denied',
        reason: 'operation',
      });
    await denied('org-a');
    await denied('org-a');
    await denied('org-b');
    await audit.record({
      actor: 'u1',
      role: 'admin',
      operation: 'domains.read',
      organizationId: 'org-a',
      target: null,
      outcome: 'allowed',
    });
    await db.query(
      "UPDATE portal_audit SET at = '2020-01-01T00:00:00Z' WHERE id = (SELECT min(id) FROM portal_audit)",
    );
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    expect(await audit.countDenied('org-a', since)).toBe(1);
    expect(await audit.countDenied('org-b', since)).toBe(1);
    expect(await audit.countDenied('org-c', since)).toBe(0);
    expect(await audit.countDenied('org-a', new Date('2019-01-01T00:00:00Z'))).toBe(2);
  });

  it('reads a missing count as zero', async () => {
    const audit = new AuditStore({ query: () => Promise.resolve({ rows: [] as never[], rowCount: 0 }) });
    expect(await audit.countDenied('org-a', new Date())).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
