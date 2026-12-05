// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/portal-service-edges.test.ts
// Responsibility:   Implements portal-service-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortalDenied, PortalNotFound, PortalService } from './portal.service.js';
import { AuditStore, RoleStore } from './stores.js';
import { memoryDatabase } from './test-support/database.js';
import type { ControlPlaneClient, HomeClient, SecurityEvent } from './upstream.js';

const ORG_A = 'org-a';
const ORG_B = 'org-b';

const SECURITY_EVENT: SecurityEvent = {
  at: '2026-11-05T10:00:00.000Z',
  event: 'auth.failed',
  remoteIp: '203.0.113.9',
  account: null,
  protocol: 'imap',
  details: {},
};

let audit: AuditStore;
let roles: RoleStore;
let portal: PortalService;
let controlPlane: {
  domain: ReturnType<typeof vi.fn>;
  domains: ReturnType<typeof vi.fn>;
  lists: ReturnType<typeof vi.fn>;
  trace: ReturnType<typeof vi.fn>;
  securityEvents: ReturnType<typeof vi.fn>;
};
let home: { findByEmail: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  const db = await memoryDatabase();
  roles = new RoleStore(db);
  audit = new AuditStore(db);
  controlPlane = {
    domain: vi.fn((name: string) => Promise.resolve({ name, organizationId: ORG_B })),
    domains: vi.fn().mockResolvedValue([{ name: 'a.example', organizationId: ORG_A }]),
    lists: vi.fn().mockResolvedValue([]),
    trace: vi.fn().mockResolvedValue([]),
    securityEvents: vi.fn().mockResolvedValue([SECURITY_EVENT]),
  };
  home = { findByEmail: vi.fn().mockResolvedValue({ id: 'u1', status: 'active' }) };
  portal = new PortalService(
    roles,
    audit,
    controlPlane as unknown as ControlPlaneClient,
    home as unknown as HomeClient,
  );
  await roles.grant({ subject: 'admin-a', organizationId: ORG_A, role: 'admin' }, null);
  await roles.grant({ subject: 'helpdesk-a', organizationId: ORG_A, role: 'helpdesk' }, null);
  await roles.grant({ subject: 'auditor-platform', organizationId: null, role: 'auditor' }, null);
});

describe('PortalService.findAccount', () => {
  it('asks Home for the address in lower case without the spaces around it', async () => {
    expect(await portal.findAccount('admin-a', ORG_A, '  Ewa@Example.COM ')).toEqual({
      id: 'u1',
      status: 'active',
    });
    expect(home.findByEmail).toHaveBeenCalledWith('ewa@example.com');
  });

  it('keeps the address out of the audit log', async () => {
    await portal.findAccount('admin-a', ORG_A, 'ewa@example.com');
    const [entry] = await audit.list(ORG_A, 1);
    expect(entry).toMatchObject({ operation: 'mailboxes.write', outcome: 'allowed', target: null });
    expect(JSON.stringify(entry)).not.toContain('ewa@');
  });

  it('refuses a role that cannot create mailboxes and a stranger without asking Home', async () => {
    await expect(portal.findAccount('helpdesk-a', ORG_A, 'ewa@example.com')).rejects.toEqual(
      new PortalDenied('operation'),
    );
    await expect(portal.findAccount('stranger', ORG_A, 'ewa@example.com')).rejects.toEqual(
      new PortalDenied('no-role'),
    );
    expect(home.findByEmail).not.toHaveBeenCalled();
  });
});

describe('PortalService.securityEvents', () => {
  const range = { from: '2026-11-04T10:00:00.000Z', to: '2026-11-05T10:00:00.000Z', limit: 25 };

  it('serves a platform role and passes the caller on as the actor', async () => {
    expect(await portal.securityEvents('auditor-platform', range)).toEqual([SECURITY_EVENT]);
    expect(controlPlane.securityEvents).toHaveBeenCalledWith(range, 'auditor-platform');
  });

  it('refuses people with roles only in organizations and strangers without calling the control plane', async () => {
    await expect(portal.securityEvents('admin-a', range)).rejects.toEqual(new PortalDenied('no-role'));
    await expect(portal.securityEvents('stranger', range)).rejects.toEqual(new PortalDenied('no-role'));
    expect(controlPlane.securityEvents).not.toHaveBeenCalled();
    const [entry] = await audit.list(null, 1);
    expect(entry).toMatchObject({ actor: 'stranger', operation: 'audit.read', outcome: 'denied' });
  });
});

describe('PortalService checks of the organization of a domain', () => {
  it('audits a person without any role who asks about a domain of another organization', async () => {
    await expect(portal.lists('stranger', ORG_A, 'b.example')).rejects.toBeInstanceOf(PortalNotFound);
    const [entry] = await audit.list(ORG_A, 1);
    expect(entry).toMatchObject({
      actor: 'stranger',
      role: null,
      operation: 'domains.read',
      target: 'b.example',
      outcome: 'denied',
      reason: 'organization',
    });
    expect(controlPlane.lists).not.toHaveBeenCalled();
  });
});

describe('PortalService.trace without a filter', () => {
  it('searches the range as given and records the search without a target', async () => {
    await portal.trace('helpdesk-a', ORG_A, {
      from: '2026-11-04T10:00:00.000Z',
      to: '2026-11-05T10:00:00.000Z',
      limit: 10,
    });
    expect(controlPlane.trace).toHaveBeenCalledOnce();
    const [entry] = await audit.list(ORG_A, 1);
    expect(entry).toMatchObject({ operation: 'trace.read', outcome: 'allowed', target: null });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
