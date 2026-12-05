// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/platform.test.ts
// Responsibility:   Implements platform.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './bootstrap.js';
import { PortalService } from './portal.service.js';
import { AuditStore, RoleStore } from './stores.js';
import { memoryDatabase } from './test-support/database.js';
import { type ControlPlaneClient, type HomeClient, UpstreamError } from './upstream.js';

const ORG_A = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
const ORG_B = '1c7d8b3f-9e2a-4d4b-8f6c-2b3c4d5e6f70';
const ALICE = '2d8e9c4a-0f3b-4e5c-9a7d-3c4d5e6f7081';
const GONE = '3e9f0d5b-1a4c-4f6d-8b8e-4d5e6f708192';

const monitoring = {
  checkedAt: '2026-10-11T10:00:00.000Z',
  database: 'ok',
  mailServer: { ok: true, latencyMs: 12 },
  queue: { total: 2, deferred: 1, oldestAgeSeconds: 600 },
  certificates: [],
  reports: { lastCollectedAt: null, failedMailboxes: null },
};

let app: INestApplication | null = null;

async function start() {
  const db = await memoryDatabase();
  const roles = new RoleStore(db);
  await roles.grant({ subject: 'platform-owner', organizationId: null, role: 'owner' }, null);
  await roles.grant({ subject: 'platform-admin', organizationId: null, role: 'admin' }, null);
  await roles.grant({ subject: 'platform-auditor', organizationId: null, role: 'auditor' }, null);
  await roles.grant({ subject: 'platform-helpdesk', organizationId: null, role: 'helpdesk' }, null);
  await roles.grant({ subject: 'admin-a', organizationId: ORG_A, role: 'admin' }, null);
  await roles.grant({ subject: 'helpdesk-a', organizationId: ORG_A, role: 'helpdesk' }, null);
  await roles.grant({ subject: 'owner-a', organizationId: ORG_A, role: 'owner' }, null);
  const controlPlane = {
    domain: vi.fn((name: string) =>
      name === 'unknown.example'
        ? Promise.reject(new UpstreamError('control-plane', 404))
        : Promise.resolve({ name, organizationId: name === 'b.example' ? ORG_B : ORG_A }),
    ),
    domainDns: vi.fn((name: string) => Promise.resolve({ records: [], zoneFile: `$ORIGIN ${name}.\n` })),
    verifyDomain: vi.fn((name: string) => Promise.resolve({ domain: name, ready: false, checks: [] })),
    deleteDomain: vi.fn(() => Promise.resolve()),
    rotateDkim: vi.fn((name: string) => Promise.resolve({ name, organizationId: ORG_A })),
    dmarcReport: vi.fn((domain: string) => Promise.resolve({ domain, reports: 1, messages: 15 })),
    tlsReport: vi.fn((domain: string) => Promise.resolve({ domain, reports: 2 })),
    createMailbox: vi.fn((input: { localPart: string; domain: string }) =>
      Promise.resolve({ id: 'm-new', address: `${input.localPart}@${input.domain}` }),
    ),
    deleteMailbox: vi.fn(() => Promise.resolve()),
    setLegalHold: vi.fn((id: string, legalHold: boolean) => Promise.resolve({ id, legalHold })),
    mailbox: vi.fn((id: string) =>
      Promise.resolve(
        id === 'system'
          ? { id, ownerSubject: null, address: 'postmaster@a.example', domain: 'a.example' }
          : { id, ownerSubject: ALICE, address: 'alice@a.example', domain: 'a.example' },
      ),
    ),
    monitoring: vi.fn(() => Promise.resolve(monitoring)),
    serviceAudit: vi.fn(() =>
      Promise.resolve([{ id: 7, at: '2026-10-11T09:00:00Z', actor: 'job', action: 'x', target: 'y' }]),
    ),
    queue: vi.fn(() => Promise.resolve([{ id: 'q1', returnPath: 'a@a.example', recipients: [] }])),
    cancelQueued: vi.fn(() => Promise.resolve()),
    members: vi.fn(() =>
      Promise.resolve(
        Array.from({ length: 5 }, (_, index) => ({
          subject: `member-${index}`,
          mailboxes: [{ id: `m${index}`, address: `person${index}@a.example` }],
        })),
      ),
    ),
    live: vi.fn(() => Promise.resolve('up')),
  };
  const home = {
    user: vi.fn((id: string) =>
      Promise.resolve({
        id,
        email: `${id}@example.com`,
        displayName: id === 'member-3' ? 'Zofia' : id,
        status: id === GONE ? 'deleted' : id === 'member-4' ? 'disabled' : 'active',
      }),
    ),
    live: vi.fn(() => Promise.resolve('up')),
  };
  const portal = new PortalService(
    roles,
    new AuditStore(db),
    controlPlane as unknown as ControlPlaneClient,
    home as unknown as HomeClient,
  );
  app = await createApp({ portal, verify: (token) => Promise.resolve(token) }, false);
  await app.init();
  return { server: app.getHttpServer() as never, controlPlane, home, roles };
}

afterEach(async () => {
  await app?.close();
  app = null;
});

const as = (subject: string) => ({ authorization: `Bearer ${subject}` });

describe('domain wizard', () => {
  it('shows the DNS records to an administrator, a helpdesk and refuses the domain of another organization', async () => {
    const { server, controlPlane } = await start();
    const dns = await request(server)
      .get(`/v1/organizations/${ORG_A}/domains/a.example/dns`)
      .set(as('admin-a'))
      .expect(200);
    expect(dns.body.zoneFile).toBe('$ORIGIN a.example.\n');
    await request(server)
      .get(`/v1/organizations/${ORG_A}/domains/a.example/dns`)
      .set(as('helpdesk-a'))
      .expect(200);
    await request(server)
      .get(`/v1/organizations/${ORG_A}/domains/b.example/dns`)
      .set(as('admin-a'))
      .expect(404);
    await request(server)
      .get(`/v1/organizations/${ORG_B}/domains/b.example/dns`)
      .set(as('admin-a'))
      .expect(403);
    await request(server)
      .get(`/v1/organizations/${ORG_A}/domains/Bad_Name/dns`)
      .set(as('admin-a'))
      .expect(400);
    expect(controlPlane.domainDns).toHaveBeenCalledTimes(2);
  });

  it('verifies, rotates keys and removes a domain only for roles that may write domains', async () => {
    const { server, controlPlane } = await start();
    const base = `/v1/organizations/${ORG_A}/domains/a.example`;
    expect((await request(server).post(`${base}/verify`).set(as('admin-a')).expect(200)).body).toMatchObject({
      ready: false,
    });
    await request(server).post(`${base}/dkim/rotate`).set(as('owner-a')).expect(200);
    await request(server).delete(base).set(as('admin-a')).expect(204);
    for (const path of ['verify', 'dkim/rotate']) {
      await request(server).post(`${base}/${path}`).set(as('helpdesk-a')).expect(403);
    }
    await request(server).delete(base).set(as('helpdesk-a')).expect(403);
    expect(controlPlane.verifyDomain).toHaveBeenCalledTimes(1);
    expect(controlPlane.rotateDkim).toHaveBeenCalledTimes(1);
    expect(controlPlane.deleteDomain).toHaveBeenCalledTimes(1);
  });

  it('passes on the refusal of a domain that still has mailboxes', async () => {
    const { server, controlPlane } = await start();
    controlPlane.deleteDomain.mockRejectedValueOnce(new UpstreamError('control-plane', 409));
    const response = await request(server)
      .delete(`/v1/organizations/${ORG_A}/domains/a.example`)
      .set(as('admin-a'))
      .expect(409);
    expect(response.body.type).toContain('upstream-rejected');
  });
});

describe('domain reports', () => {
  it('serves DMARC and TLS summaries to roles that read reports, with the range passed on', async () => {
    const { server, controlPlane } = await start();
    const base = `/v1/organizations/${ORG_A}/domains/a.example/reports`;
    const range = { from: '2026-10-01T00:00:00Z', to: '2026-10-08T00:00:00Z' };
    await request(server).get(`${base}/dmarc`).query(range).set(as('helpdesk-a')).expect(200);
    await request(server).get(`${base}/tls`).set(as('admin-a')).expect(200);
    expect(controlPlane.dmarcReport).toHaveBeenCalledWith('a.example', range);
    expect(controlPlane.tlsReport).toHaveBeenCalledWith('a.example', {});
    await request(server).get(`${base}/dmarc`).query({ from: 'yesterday' }).set(as('admin-a')).expect(400);
    await request(server).get(`${base}/dmarc`).expect(401);
    await request(server).get(`${base}/dmarc`).set(as('nobody')).expect(403);
  });
});

describe('mailboxes of users', () => {
  const body = { localPart: 'ewa.nowak', domain: 'a.example', displayName: 'Ewa Nowak' };

  it('creates a mailbox for an active Home account in a domain of the organization', async () => {
    const { server, controlPlane } = await start();
    const response = await request(server)
      .post(`/v1/organizations/${ORG_A}/users/${ALICE}/mailboxes`)
      .set(as('admin-a'))
      .send(body)
      .expect(201);
    expect(response.body).toEqual({ id: 'm-new', address: 'ewa.nowak@a.example' });
    expect(controlPlane.createMailbox).toHaveBeenCalledWith({ ...body, ownerSubject: ALICE }, 'admin-a');
    await request(server)
      .post(`/v1/organizations/${ORG_A}/users/${ALICE}/mailboxes`)
      .set(as('admin-a'))
      .send({ localPart: 'a.b', domain: 'a.example' })
      .expect(201);
  });

  it('refuses accounts Home does not serve, other organizations, other roles and bad input', async () => {
    const { server } = await start();
    const url = (user: string, org = ORG_A) => `/v1/organizations/${org}/users/${user}/mailboxes`;
    const conflict = await request(server).post(url(GONE)).set(as('admin-a')).send(body).expect(409);
    expect(conflict.body.type).toContain('conflict');
    await request(server).post(url(ALICE)).set(as('helpdesk-a')).send(body).expect(403);
    await request(server)
      .post(url(ALICE))
      .set(as('admin-a'))
      .send({ ...body, domain: 'b.example' })
      .expect(404);
    await request(server)
      .post(url(ALICE))
      .set(as('admin-a'))
      .send({ ...body, localPart: 'Ewa Nowak' })
      .expect(400);
    await request(server).post(url('not-a-uuid')).set(as('admin-a')).send(body).expect(400);
  });

  it('deletes a mailbox of the organization and refuses system mailboxes and other roles', async () => {
    const { server, controlPlane } = await start();
    await request(server).delete('/v1/mailboxes/m1').set(as('admin-a')).expect(204);
    expect(controlPlane.deleteMailbox).toHaveBeenCalledWith('m1', 'admin-a');
    await request(server).delete('/v1/mailboxes/system').set(as('admin-a')).expect(404);
    await request(server).delete('/v1/mailboxes/m1').set(as('helpdesk-a')).expect(403);
    controlPlane.deleteMailbox.mockRejectedValueOnce(new UpstreamError('control-plane', 409));
    await request(server).delete('/v1/mailboxes/m1').set(as('admin-a')).expect(409);
  });

  it('lets only the role with legal-hold.write change a hold', async () => {
    const { server } = await start();
    await request(server)
      .put('/v1/mailboxes/m1/legal-hold')
      .set(as('admin-a'))
      .send({ enabled: true })
      .expect(200);
    await request(server)
      .put('/v1/mailboxes/m1/legal-hold')
      .set(as('helpdesk-a'))
      .send({ enabled: true })
      .expect(403);
  });
});

describe('users of an organization', () => {
  it('cuts the page before asking Home when nothing is searched for', async () => {
    const { server, home } = await start();
    const page = await request(server)
      .get(`/v1/organizations/${ORG_A}/users`)
      .query({ limit: 2, offset: 1 })
      .set(as('admin-a'))
      .expect(200);
    expect(page.body.map((user: { id: string }) => user.id)).toEqual(['member-1', 'member-2']);
    expect(home.user).toHaveBeenCalledTimes(2);
  });

  it('searches all members, then pages the matches', async () => {
    const { server, home } = await start();
    const found = await request(server)
      .get(`/v1/organizations/${ORG_A}/users`)
      .query({ query: 'ZOFIA' })
      .set(as('admin-a'))
      .expect(200);
    expect(found.body.map((user: { id: string }) => user.id)).toEqual(['member-3']);
    expect(home.user).toHaveBeenCalledTimes(5);
    const second = await request(server)
      .get(`/v1/organizations/${ORG_A}/users`)
      .query({ query: 'person', limit: 2, offset: 4 })
      .set(as('admin-a'))
      .expect(200);
    expect(second.body.map((user: { id: string }) => user.id)).toEqual(['member-4']);
    await request(server)
      .get(`/v1/organizations/${ORG_A}/users`)
      .query({ limit: 0 })
      .set(as('admin-a'))
      .expect(400);
  });
});

describe('platform views', () => {
  it('serves monitoring, the control-plane audit and the queue to platform roles only', async () => {
    const { server, controlPlane } = await start();
    for (const subject of ['platform-owner', 'platform-admin', 'platform-auditor', 'platform-helpdesk']) {
      expect(
        (await request(server).get('/v1/platform/monitoring').set(as(subject)).expect(200)).body.mailServer
          .ok,
      ).toBe(true);
      await request(server).get('/v1/platform/queue').set(as(subject)).expect(200);
    }
    for (const subject of ['admin-a', 'owner-a']) {
      await request(server).get('/v1/platform/monitoring').set(as(subject)).expect(403);
      await request(server).get('/v1/platform/queue').set(as(subject)).expect(403);
      await request(server).get('/v1/platform/audit').set(as(subject)).expect(403);
    }
    await request(server).get('/v1/platform/audit').set(as('platform-helpdesk')).expect(403);
    const audit = await request(server)
      .get('/v1/platform/audit')
      .query({ limit: 5, before: 20 })
      .set(as('platform-auditor'))
      .expect(200);
    expect(audit.body).toHaveLength(1);
    expect(controlPlane.serviceAudit).toHaveBeenCalledWith(5, 20);
    await request(server)
      .get('/v1/platform/audit')
      .query({ limit: 'many' })
      .set(as('platform-auditor'))
      .expect(400);
    await request(server)
      .get('/v1/platform/queue')
      .query({ limit: 501 })
      .set(as('platform-admin'))
      .expect(400);
  });

  it('cancels a queued message for platform roles with queue.write and records the actor', async () => {
    const { server, controlPlane } = await start();
    await request(server).delete('/v1/platform/queue/q1').set(as('platform-admin')).expect(204);
    expect(controlPlane.cancelQueued).toHaveBeenCalledWith('q1', 'platform-admin');
    await request(server).delete('/v1/platform/queue/q1').set(as('platform-auditor')).expect(403);
    await request(server).delete('/v1/platform/queue/q1').set(as('admin-a')).expect(403);
    await request(server).delete('/v1/platform/queue/bad id').set(as('platform-admin')).expect(400);
  });
});

describe('platform roles', () => {
  it('lists platform administrators and lets a platform owner give and withdraw roles', async () => {
    const { server, roles } = await start();
    const list = await request(server).get('/v1/platform/admins').set(as('platform-owner')).expect(200);
    expect(list.body.map((entry: { subject: string }) => entry.subject)).toEqual([
      'platform-admin',
      'platform-auditor',
      'platform-helpdesk',
      'platform-owner',
    ]);
    await request(server)
      .put('/v1/platform/admins/newcomer')
      .set(as('platform-owner'))
      .send({ role: 'admin' })
      .expect(204);
    expect((await roles.rolesOf('newcomer'))[0]).toMatchObject({ organizationId: null, role: 'admin' });
    await request(server).delete('/v1/platform/admins/newcomer').set(as('platform-owner')).expect(204);
    expect(await roles.rolesOf('newcomer')).toEqual([]);
    await request(server).delete('/v1/platform/admins/newcomer').set(as('platform-owner')).expect(404);
  });

  it('refuses everyone but platform owners, self-changes and unknown roles', async () => {
    const { server } = await start();
    await request(server)
      .put('/v1/platform/admins/x')
      .set(as('platform-admin'))
      .send({ role: 'auditor' })
      .expect(403);
    await request(server)
      .put('/v1/platform/admins/x')
      .set(as('owner-a'))
      .send({ role: 'auditor' })
      .expect(403);
    await request(server)
      .put('/v1/platform/admins/platform-owner')
      .set(as('platform-owner'))
      .send({ role: 'admin' })
      .expect(403);
    await request(server)
      .put('/v1/platform/admins/x')
      .set(as('platform-owner'))
      .send({ role: 'root' })
      .expect(400);
    await request(server).delete('/v1/platform/admins/platform-owner').set(as('platform-owner')).expect(403);
    await request(server).get('/v1/platform/admins').set(as('owner-a')).expect(403);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
