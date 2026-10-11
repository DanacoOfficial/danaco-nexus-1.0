import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { bearerToken, tokenVerifier } from './auth.js';
import { createApp, JsonLogger } from './bootstrap.js';
import { loadConfig } from './config.js';
import { PortalService } from './portal.service.js';
import { AuditStore, RoleStore } from './stores.js';
import { memoryDatabase } from './test-support/database.js';
import { type ControlPlaneClient, type HomeClient, UpstreamError } from './upstream.js';

const ISSUER = 'https://home.example.com';
const ORG_A = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';
const ORG_B = '1c7d8b3f-9e2a-4d4b-8f6c-2b3c4d5e6f70';
const ALICE = '2d8e9c4a-0f3b-4e5c-9a7d-3c4d5e6f7081';
const BOB = '3e9f0d5b-1a4c-4f6d-8b8e-4d5e6f708192';

let sign: (subject: string, scope?: string, audience?: string, clientId?: string) => Promise<string>;
let verify: ReturnType<typeof tokenVerifier>;

beforeAll(async () => {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  verify = tokenVerifier(
    { HOME_ISSUER: `${ISSUER}/`, HOME_AUDIENCE: 'nexus-mail', HOME_CLIENTS: ['nexus-mail-admin'] },
    createLocalJWKSet({ keys: [jwk] }),
  );
  sign = (subject, scope = 'openid nexus.mail', audience = 'nexus-mail', clientId = 'nexus-mail-admin') =>
    new SignJWT({ scope, client_id: clientId })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })
      .setIssuer(ISSUER)
      .setAudience(audience)
      .setSubject(subject)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
});

let app: INestApplication | null = null;

async function start(
  overrides: { domains?: () => Promise<unknown>; createDomain?: () => Promise<unknown> } = {},
) {
  const db = await memoryDatabase();
  const roles = new RoleStore(db);
  await roles.grant({ subject: 'admin-a', organizationId: ORG_A, role: 'admin' }, null);
  await roles.grant({ subject: 'helpdesk-a', organizationId: ORG_A, role: 'helpdesk' }, null);
  await roles.grant({ subject: 'owner-a', organizationId: ORG_A, role: 'owner' }, null);
  const controlPlane = {
    organizations: vi.fn(() => Promise.resolve([{ id: ORG_A, name: 'Org A' }])),
    members: vi.fn(() =>
      Promise.resolve([
        { subject: ALICE, mailboxes: [{ id: 'm1', address: 'a@a.example' }] },
        { subject: BOB, mailboxes: [{ id: 'm2', address: 'b@a.example' }] },
      ]),
    ),
    domains: vi.fn(
      overrides.domains ??
        (() =>
          Promise.resolve([{ name: 'a.example', kind: 'custom', organizationId: ORG_A, verified: true }])),
    ),
    createDomain: vi.fn(
      overrides.createDomain ??
        ((name: string) => Promise.resolve({ name, kind: 'custom', organizationId: ORG_A, verified: false })),
    ),
    upsertOrganization: vi.fn(() => Promise.resolve()),
    domain: vi.fn((name: string) =>
      Promise.resolve({ name, organizationId: name === 'b.example' ? ORG_B : ORG_A }),
    ),
    lists: vi.fn(() => Promise.resolve([])),
    createList: vi.fn((_d: string, localPart: string) =>
      Promise.resolve({ id: 'l1', address: `${localPart}@a.example` }),
    ),
    setListRecipients: vi.fn((_d: string, id: string, recipients: string[]) =>
      Promise.resolve({ id, recipients }),
    ),
    deleteList: vi.fn(() => Promise.resolve()),
    retention: vi.fn(() => Promise.resolve({ retentionDays: null })),
    setRetention: vi.fn((_id: string, retentionDays: number | null) => Promise.resolve({ retentionDays })),
    live: vi.fn(() => Promise.resolve('up')),
    quarantine: vi.fn(() =>
      Promise.resolve({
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
        failed: 0,
      }),
    ),
    releaseQuarantined: vi.fn(() => Promise.resolve()),
    deleteQuarantined: vi.fn(() => Promise.reject(new UpstreamError('control-plane', 409))),
    sharedMailboxes: vi.fn(() => Promise.resolve([])),
    createSharedMailbox: vi.fn((_org: string, input: { localPart: string; domain: string }) =>
      Promise.resolve({ id: 's1', address: `${input.localPart}@${input.domain}`, members: [] }),
    ),
    grantSharedMailbox: vi.fn(() => Promise.resolve({ id: 's1', members: [] })),
    revokeSharedMailbox: vi.fn(() => Promise.resolve()),
    deleteSharedMailbox: vi.fn(() => Promise.reject(new UpstreamError('control-plane', 409))),
    mailboxesOf: vi.fn(() =>
      Promise.resolve([{ id: 'm1', ownerSubject: ALICE, address: 'a@a.example', domain: 'a.example' }]),
    ),
    mailbox: vi.fn((id: string) =>
      Promise.resolve(
        id === 'm-b'
          ? { id, ownerSubject: BOB, address: 'b@b.example', domain: 'b.example' }
          : { id: 'm1', ownerSubject: ALICE, address: 'a@a.example', domain: 'a.example' },
      ),
    ),
    setQuota: vi.fn((id: string, quotaBytes: number) => Promise.resolve({ id, quotaBytes })),
    organizationLimits: vi.fn(() =>
      Promise.resolve({ dailyRecipients: null, maxMessageBytes: null, maxRecipients: null }),
    ),
    setOrganizationLimits: vi.fn((_id: string, limits: object) => Promise.resolve(limits)),
    mailboxLimits: vi.fn(() =>
      Promise.resolve({ dailyRecipients: 20, maxMessageBytes: null, maxRecipients: null }),
    ),
    setMailboxLimits: vi.fn((_id: string, limits: object) => Promise.resolve(limits)),
    setAliases: vi.fn((id: string, aliases: string[]) => Promise.resolve({ id, aliases })),
    setLegalHold: vi.fn((id: string, legalHold: boolean) => Promise.resolve({ id, legalHold })),
    setSuspended: vi.fn((id: string, suspended: boolean) => Promise.resolve({ id, suspended })),
    trace: vi.fn(() =>
      Promise.resolve([
        {
          at: '2026-09-30T10:00:00.000Z',
          event: 'delivered',
          queueId: 'q1',
          messageId: '<m1@example>',
          sender: 'ext@other.example',
          recipient: 'ewa@a.example',
          remoteHost: null,
          status: '250',
        },
      ]),
    ),
  };
  const directory: Record<string, unknown> = {
    [ALICE]: { id: ALICE, email: 'a@example.com', displayName: 'A', status: 'active' },
    [BOB]: { id: BOB, email: 'b@example.com', displayName: 'B', status: 'disabled' },
  };
  const home = {
    user: vi.fn((id: string) =>
      directory[id] ? Promise.resolve(directory[id]) : Promise.reject(new UpstreamError('home', 404)),
    ),
    live: vi.fn(() => Promise.resolve('down')),
  };
  const portal = new PortalService(
    roles,
    new AuditStore(db),
    controlPlane as unknown as ControlPlaneClient,
    home as unknown as HomeClient,
    ['platform-owner'],
  );
  app = await createApp({ portal, verify }, false);
  await app.init();
  return { server: app.getHttpServer() as never, controlPlane, home };
}

afterEach(async () => {
  await app?.close();
  app = null;
});

const auth = async (subject: string) => `Bearer ${await sign(subject)}`;

describe('admin API', () => {
  it('reports the caller roles and serves the operations of the role', async () => {
    const { server, controlPlane } = await start();
    expect(
      (
        await request(server)
          .get('/v1/me')
          .set('authorization', await auth('admin-a'))
      ).body,
    ).toEqual({
      subject: 'admin-a',
      roles: [{ subject: 'admin-a', organizationId: ORG_A, role: 'admin' }],
    });
    const token = await auth('admin-a');
    expect(
      (await request(server).get(`/v1/organizations/${ORG_A}/domains`).set('authorization', token)).body,
    ).toHaveLength(1);
    const created = await request(server)
      .post(`/v1/organizations/${ORG_A}/domains`)
      .set('authorization', token)
      .send({ name: 'new.example' });
    expect(created.status).toBe(201);
    expect(controlPlane.createDomain).toHaveBeenCalledWith('new.example', ORG_A);
    expect(
      (await request(server).get(`/v1/organizations/${ORG_A}/users?query=a@`).set('authorization', token))
        .body,
    ).toEqual([
      {
        id: ALICE,
        email: 'a@example.com',
        displayName: 'A',
        status: 'active',
        mailboxes: [{ id: 'm1', address: 'a@a.example' }],
      },
    ]);
    expect(
      (await request(server).get(`/v1/organizations/${ORG_A}/users`).set('authorization', token)).status,
    ).toBe(200);
    expect(
      (await request(server).post(`/v1/users/${ALICE}/disable`).set('authorization', token)).status,
    ).toBe(404);
    expect(
      (await request(server).get(`/v1/organizations/${ORG_A}/admins`).set('authorization', token)).body,
    ).toHaveLength(3);
    const audit = await request(server)
      .get(`/v1/organizations/${ORG_A}/audit?limit=5`)
      .set('authorization', token);
    expect(audit.body).toHaveLength(5);
    expect((await request(server).get('/health')).body).toEqual({ status: 'ok' });
  });

  it('lets the owner grant and revoke roles', async () => {
    const { server } = await start();
    const token = await auth('owner-a');
    expect(
      (
        await request(server)
          .put(`/v1/organizations/${ORG_A}/admins/carol`)
          .set('authorization', token)
          .send({ role: 'auditor' })
      ).status,
    ).toBe(204);
    expect(
      (await request(server).delete(`/v1/organizations/${ORG_A}/admins/carol`).set('authorization', token))
        .status,
    ).toBe(204);
    expect(
      (await request(server).delete(`/v1/organizations/${ORG_A}/admins/carol`).set('authorization', token))
        .status,
    ).toBe(404);
  });

  it('answers 403 to escalation attempts and 401 without a valid portal token', async () => {
    const { server, controlPlane } = await start();
    const helpdesk = await auth('helpdesk-a');
    const grant = await request(server)
      .put(`/v1/organizations/${ORG_A}/admins/helpdesk-a`)
      .set('authorization', helpdesk)
      .send({ role: 'owner' });
    expect(grant.status).toBe(403);
    expect(JSON.parse(grant.text)).toMatchObject({
      type: 'https://docs.danaco-nexus.pl/nexus-mail/problems/forbidden',
      status: 403,
    });
    expect(
      (
        await request(server)
          .post(`/v1/organizations/${ORG_A}/domains`)
          .set('authorization', helpdesk)
          .send({ name: 'x.example' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(server)
          .put('/v1/mailboxes/m-b/suspended')
          .set('authorization', await auth('admin-a'))
          .send({ enabled: true })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(server)
          .get(`/v1/organizations/${ORG_B}/domains`)
          .set('authorization', await auth('admin-a'))
      ).status,
    ).toBe(403);
    expect(controlPlane.setSuspended).not.toHaveBeenCalled();
    expect(controlPlane.createDomain).not.toHaveBeenCalled();

    const missing = await request(server).get('/v1/me');
    expect(missing.status).toBe(401);
    expect(missing.headers['www-authenticate']).toBe('Bearer');
    expect(
      (
        await request(server)
          .get('/v1/me')
          .set('authorization', `Bearer ${await sign('x', 'openid nexus.sync')}`)
      ).status,
    ).toBe(401);
    expect(
      (
        await request(server)
          .get('/v1/me')
          .set('authorization', `Bearer ${await sign('x', 'nexus.mail', 'nexus-api')}`)
      ).status,
    ).toBe(401);
    // A webmail token is a Nexus Mail token too, but not one of the portal.
    expect(
      (
        await request(server)
          .get('/v1/me')
          .set('authorization', `Bearer ${await sign('x', 'nexus.mail', 'nexus-mail', 'nexus-mail-web')}`)
      ).status,
    ).toBe(401);
  });

  it('validates identifiers and bodies', async () => {
    const { server } = await start();
    const token = await auth('owner-a');
    expect(
      (await request(server).get('/v1/organizations/not-a-uuid/domains').set('authorization', token)).status,
    ).toBe(400);
    expect(
      (
        await request(server)
          .put(`/v1/organizations/${ORG_A}/admins/x`)
          .set('authorization', token)
          .send({ role: 'root' })
      ).status,
    ).toBe(400);
    expect(
      (await request(server).post(`/v1/organizations/${ORG_A}/domains`).set('authorization', token).send({}))
        .status,
    ).toBe(400);
    expect(
      (await request(server).get(`/v1/organizations/${ORG_A}/audit?limit=0`).set('authorization', token))
        .status,
    ).toBe(400);
    expect((await request(server).get('/v1/unknown').set('authorization', token)).status).toBe(404);
  });

  it('maps upstream failures without leaking their text', async () => {
    const rejected = await start({
      createDomain: () => Promise.reject(new UpstreamError('control-plane', 409)),
    });
    const token = await auth('admin-a');
    const conflict = await request(rejected.server)
      .post(`/v1/organizations/${ORG_A}/domains`)
      .set('authorization', token)
      .send({ name: 'a.example' });
    expect(conflict.status).toBe(409);
    await app?.close();
    const down = await start({ domains: () => Promise.reject(new UpstreamError('control-plane', 503)) });
    expect(
      (await request(down.server).get(`/v1/organizations/${ORG_A}/domains`).set('authorization', token))
        .status,
    ).toBe(502);
    await app?.close();
    const broken = await start({ domains: () => Promise.reject(new Error('bug with secret detail')) });
    const failure = await request(broken.server)
      .get(`/v1/organizations/${ORG_A}/domains`)
      .set('authorization', token);
    expect(failure.status).toBe(500);
    expect(failure.text).not.toContain('secret');
  });
});

describe('organizations', () => {
  it('lists the organizations of the caller and lets a platform owner create one', async () => {
    const { server, controlPlane } = await start();
    const mine = await request(server)
      .get('/v1/organizations')
      .set('authorization', await auth('admin-a'));
    expect(mine.body).toEqual([{ id: ORG_A, name: 'Org A' }]);
    const owner = await auth('platform-owner');
    expect((await request(server).get('/v1/me').set('authorization', owner)).body.roles).toEqual([
      { subject: 'platform-owner', organizationId: null, role: 'owner' },
    ]);
    const created = await request(server)
      .post('/v1/organizations')
      .set('authorization', owner)
      .send({ name: ' Nowa ' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: 'Nowa' });
    expect(controlPlane.upsertOrganization).toHaveBeenCalledWith(created.body.id, 'Nowa');
    expect(
      (
        await request(server)
          .post('/v1/organizations')
          .set('authorization', await auth('owner-a'))
          .send({ name: 'X' })
      ).status,
    ).toBe(403);
    expect(
      (await request(server).post('/v1/organizations').set('authorization', owner).send({ name: '' })).status,
    ).toBe(400);
    expect(
      (await request(server).get(`/v1/organizations/${ORG_A}/policy`).set('authorization', owner)).status,
    ).toBe(404);
  });
});

describe('organization overview', () => {
  it('summarizes the organization for a reader and refuses a stranger', async () => {
    const { server } = await start();
    const path = `/v1/organizations/${ORG_A}/overview`;
    const response = await request(server)
      .get(path)
      .set('authorization', await auth('helpdesk-a'));
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      domains: { total: 1, verified: 1 },
      users: { total: 2, disabled: 1 },
      retention: { retentionDays: null },
      deniedLast24h: 0,
      services: { controlPlane: 'up', home: 'down' },
    });
    const refused = await request(server)
      .get(path)
      .set('authorization', await auth('stranger'));
    expect(refused.status).toBe(403);
    expect(
      (
        await request(server)
          .get('/v1/organizations/x/overview')
          .set('authorization', await auth('admin-a'))
      ).status,
    ).toBe(400);
  });
});

describe('organization mail retention', () => {
  it('reads and changes the retention and validates the input', async () => {
    const { server, controlPlane } = await start();
    const token = await auth('owner-a');
    const path = `/v1/organizations/${ORG_A}/retention`;
    expect((await request(server).get(path).set('authorization', token)).body).toEqual({
      retentionDays: null,
    });
    const changed = await request(server).put(path).set('authorization', token).send({ retentionDays: 365 });
    expect(changed.status).toBe(200);
    expect(changed.body).toEqual({ retentionDays: 365 });
    expect(controlPlane.setRetention).toHaveBeenLastCalledWith(ORG_A, 365);
    const cleared = await request(server).put(path).set('authorization', token).send({ retentionDays: null });
    expect(cleared.body).toEqual({ retentionDays: null });
    for (const body of [{}, { retentionDays: 0 }, { retentionDays: 3651 }, { retentionDays: 'x' }]) {
      expect((await request(server).put(path).set('authorization', token).send(body)).status).toBe(400);
    }
  });
});

describe('sending limits', () => {
  const limits = { dailyRecipients: 500, maxMessageBytes: 10_485_760, maxRecipients: 50 };

  it('reads and changes the limits of an organization as an administrator, and refuses a helpdesk', async () => {
    const { server, controlPlane } = await start();
    const path = `/v1/organizations/${ORG_A}/limits`;
    const read = await request(server)
      .get(path)
      .set('authorization', await auth('admin-a'));
    expect(read.body).toEqual({ dailyRecipients: null, maxMessageBytes: null, maxRecipients: null });
    const changed = await request(server)
      .put(path)
      .set('authorization', await auth('admin-a'))
      .send(limits);
    expect(changed.body).toEqual(limits);
    expect(controlPlane.setOrganizationLimits).toHaveBeenLastCalledWith(ORG_A, limits, 'admin-a');
    const refused = await request(server)
      .put(path)
      .set('authorization', await auth('helpdesk-a'))
      .send(limits);
    expect(refused.status).toBe(403);
  });

  it('validates the limits', async () => {
    const { server } = await start();
    const path = `/v1/organizations/${ORG_A}/limits`;
    for (const body of [
      {},
      { ...limits, dailyRecipients: 0 },
      { ...limits, maxMessageBytes: 100 },
      { ...limits, maxRecipients: 1001 },
      { ...limits, maxRecipients: 'x' },
    ]) {
      const response = await request(server)
        .put(path)
        .set('authorization', await auth('admin-a'))
        .send(body);
      expect(response.status).toBe(400);
    }
  });

  it('reads and changes the limits of a mailbox of the organization only', async () => {
    const { server, controlPlane } = await start();
    const own = await request(server)
      .get('/v1/mailboxes/m1/limits')
      .set('authorization', await auth('helpdesk-a'));
    expect(own.body.dailyRecipients).toBe(20);
    const changed = await request(server)
      .put('/v1/mailboxes/m1/limits')
      .set('authorization', await auth('admin-a'))
      .send(limits);
    expect(changed.status).toBe(200);
    expect(controlPlane.setMailboxLimits).toHaveBeenLastCalledWith('m1', limits, 'admin-a');
    const foreign = await request(server)
      .put('/v1/mailboxes/m-b/limits')
      .set('authorization', await auth('admin-a'))
      .send(limits);
    expect(foreign.status).toBe(403);
  });
});

describe('quarantine', () => {
  it('lists, releases and deletes quarantined messages and validates the input', async () => {
    const { server, controlPlane } = await start();
    const token = await auth('helpdesk-a');
    const base = `/v1/organizations/${ORG_A}/quarantine`;
    const listed = await request(server).get(`${base}?limit=5`).set('authorization', token);
    expect(listed.status).toBe(200);
    expect(listed.body.messages[0]).toMatchObject({ id: 'e1', spamScore: 8.2 });
    expect(controlPlane.quarantine).toHaveBeenLastCalledWith(ORG_A, 5);
    await request(server).get(base).set('authorization', token);
    expect(controlPlane.quarantine).toHaveBeenLastCalledWith(ORG_A, 100);
    expect((await request(server).get(`${base}?limit=0`).set('authorization', token)).status).toBe(400);
    const released = await request(server).post(`${base}/m1/e1/release`).set('authorization', token);
    expect(released.status).toBe(204);
    expect(controlPlane.releaseQuarantined).toHaveBeenCalledWith(ORG_A, 'm1', 'e1');
    expect((await request(server).post(`${base}/m%2F1/e1/release`).set('authorization', token)).status).toBe(
      400,
    );
    const denied = await request(server).delete(`${base}/m1/e1`).set('authorization', token);
    expect(denied.status).toBe(403);
    expect(controlPlane.deleteQuarantined).not.toHaveBeenCalled();
    const held = await request(server)
      .delete(`${base}/m1/e1`)
      .set('authorization', await auth('admin-a'));
    expect(held.status).toBe(409);
    expect(controlPlane.deleteQuarantined).toHaveBeenCalledWith(ORG_A, 'm1', 'e1');
    expect(
      (
        await request(server)
          .delete(`${base}/m1/e%20`)
          .set('authorization', await auth('admin-a'))
      ).status,
    ).toBe(400);
  });
});

describe('shared mailboxes', () => {
  it('lists, creates, shares and deletes shared mailboxes and validates the input', async () => {
    const { server, controlPlane } = await start();
    const token = await auth('admin-a');
    const base = `/v1/organizations/${ORG_A}/shared-mailboxes`;
    const listed = await request(server)
      .get(base)
      .set('authorization', await auth('helpdesk-a'));
    expect(listed.status).toBe(200);
    expect(listed.body).toEqual([]);
    const created = await request(server)
      .post(base)
      .set('authorization', token)
      .send({ localPart: 'biuro', domain: 'a.example', displayName: ' Biuro ' });
    expect(created.status).toBe(201);
    expect(controlPlane.createSharedMailbox).toHaveBeenCalledWith(ORG_A, {
      localPart: 'biuro',
      domain: 'a.example',
      displayName: 'Biuro',
    });
    await request(server)
      .post(base)
      .set('authorization', token)
      .send({ localPart: 'kontakt', domain: 'a.example' });
    expect(controlPlane.createSharedMailbox).toHaveBeenLastCalledWith(ORG_A, {
      localPart: 'kontakt',
      domain: 'a.example',
    });
    for (const body of [{ localPart: 'Biuro', domain: 'a.example' }, { localPart: 'biuro' }, {}]) {
      expect((await request(server).post(base).set('authorization', token).send(body)).status).toBe(400);
    }
    const granted = await request(server)
      .put(`${base}/s1/members`)
      .set('authorization', token)
      .send({ address: 'Ann@A.example', rights: 'read-send' });
    expect(granted.status).toBe(200);
    expect(controlPlane.grantSharedMailbox).toHaveBeenCalledWith(ORG_A, 's1', 'ann@a.example', 'read-send');
    for (const body of [
      { address: 'ann@a.example', rights: 'admin' },
      { address: 'nope', rights: 'read' },
    ]) {
      expect(
        (await request(server).put(`${base}/s1/members`).set('authorization', token).send(body)).status,
      ).toBe(400);
    }
    const forbidden = await request(server)
      .put(`${base}/s1/members`)
      .set('authorization', await auth('helpdesk-a'))
      .send({ address: 'ann@a.example', rights: 'read' });
    expect(forbidden.status).toBe(403);
    expect(forbidden.headers['content-type']).toContain('application/problem+json');
    expect((await request(server).delete(`${base}/s1/members/m1`).set('authorization', token)).status).toBe(
      204,
    );
    expect(controlPlane.revokeSharedMailbox).toHaveBeenCalledWith(ORG_A, 's1', 'm1');
    expect(
      (await request(server).delete(`${base}/s1/members/m%2F1`).set('authorization', token)).status,
    ).toBe(400);
    const held = await request(server).delete(`${base}/s1`).set('authorization', token);
    expect(held.status).toBe(409);
    expect(controlPlane.deleteSharedMailbox).toHaveBeenCalledWith(ORG_A, 's1');
    expect(
      (await request(server).get('/v1/organizations/not-a-uuid/shared-mailboxes').set('authorization', token))
        .status,
    ).toBe(400);
    expect((await request(server).get(base)).status).toBe(401);
  });
});

describe('groups', () => {
  it('lists, creates, changes and deletes groups and validates the input', async () => {
    const { server, controlPlane } = await start();
    const token = await auth('admin-a');
    const base = `/v1/organizations/${ORG_A}/domains/a.example/lists`;
    expect((await request(server).get(base).set('authorization', token)).body).toEqual([]);
    const created = await request(server)
      .post(base)
      .set('authorization', token)
      .send({ localPart: 'sales', recipients: ['x@a.example'] });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: 'l1', address: 'sales@a.example' });
    const changed = await request(server)
      .put(`${base}/l1/recipients`)
      .set('authorization', token)
      .send({ recipients: ['y@a.example'] });
    expect(changed.body).toEqual({ id: 'l1', recipients: ['y@a.example'] });
    expect((await request(server).delete(`${base}/l1`).set('authorization', token)).status).toBe(204);
    expect(controlPlane.deleteList).toHaveBeenCalledWith('a.example', 'l1');
    const invalid = await request(server)
      .post(base)
      .set('authorization', token)
      .send({ localPart: 'Sales Team', recipients: ['not-an-address'] });
    expect(invalid.status).toBe(400);
    expect(
      (
        await request(server)
          .get(`/v1/organizations/${ORG_A}/domains/A..B!/lists`)
          .set('authorization', token)
      ).status,
    ).toBe(400);
  });
});

describe('mailboxes', () => {
  it('lists the mailboxes of a user and changes quota and sending', async () => {
    const { server, controlPlane } = await start();
    const token = await auth('admin-a');
    const listed = await request(server)
      .get(`/v1/organizations/${ORG_A}/users/${ALICE}/mailboxes`)
      .set('authorization', token);
    expect(listed.body).toEqual([
      { id: 'm1', ownerSubject: ALICE, address: 'a@a.example', domain: 'a.example' },
    ]);
    const quota = await request(server)
      .put('/v1/mailboxes/m1/quota')
      .set('authorization', token)
      .send({ quotaBytes: 1024 });
    expect(quota.body).toEqual({ id: 'm1', quotaBytes: 1024 });
    const suspended = await request(server)
      .put('/v1/mailboxes/m1/suspended')
      .set('authorization', token)
      .send({ enabled: true });
    expect(suspended.body).toEqual({ id: 'm1', suspended: true });
    expect(controlPlane.setSuspended).toHaveBeenCalledWith('m1', true);
    const aliases = await request(server)
      .put('/v1/mailboxes/m1/aliases')
      .set('authorization', token)
      .send({ aliases: ['info@a.example'] });
    expect(aliases.body).toEqual({ id: 'm1', aliases: ['info@a.example'] });
    const owner = await auth('owner-a');
    const held = await request(server)
      .put('/v1/mailboxes/m1/legal-hold')
      .set('authorization', owner)
      .send({ enabled: true });
    expect(held.body).toEqual({ id: 'm1', legalHold: true });
    expect(
      (
        await request(server)
          .put('/v1/mailboxes/m1/aliases')
          .set('authorization', token)
          .send({ aliases: ['x'] })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(server)
          .put('/v1/mailboxes/m1/quota')
          .set('authorization', token)
          .send({ quotaBytes: -1 })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(server)
          .put('/v1/mailboxes/..%2Fx/suspended')
          .set('authorization', token)
          .send({ enabled: true })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(server)
          .get(`/v1/organizations/${ORG_A}/users/not-a-uuid/mailboxes`)
          .set('authorization', token)
      ).status,
    ).toBe(400);
  });
});

describe('message trace', () => {
  it('searches by address over the last day by default and validates the query', async () => {
    const { server, controlPlane } = await start();
    const token = await auth('helpdesk-a');
    const found = await request(server)
      .get(`/v1/organizations/${ORG_A}/trace?address=Ewa@A.example`)
      .set('authorization', token);
    expect(found.status).toBe(200);
    expect(found.body).toHaveLength(1);
    const [query] = controlPlane.trace.mock.calls[0] as unknown as [
      { address: string; from: string; to: string },
    ];
    expect(query.address).toBe('ewa@a.example');
    expect(Date.parse(query.to) - Date.parse(query.from)).toBe(86_400_000);
    const ranged = await request(server)
      .get(
        `/v1/organizations/${ORG_A}/trace?messageId=%3Cm1%40example%3E&from=2026-09-01T00:00:00Z&to=2026-09-02T00:00:00Z&limit=5`,
      )
      .set('authorization', token);
    expect(ranged.status).toBe(200);
    expect(controlPlane.trace).toHaveBeenLastCalledWith({
      from: '2026-09-01T00:00:00Z',
      to: '2026-09-02T00:00:00Z',
      limit: 5,
      messageId: '<m1@example>',
    });
    const missing = await request(server).get(`/v1/organizations/${ORG_A}/trace`).set('authorization', token);
    expect(missing.status).toBe(400);
  });
});

describe('configuration and helpers', () => {
  it('validates the configuration at startup', () => {
    const config = loadConfig({
      DATABASE_URL: 'postgres://u:p@127.0.0.1:15432/admin',
      HOME_ISSUER: ISSUER,
      HOME_APP_KEY: `nxa_${'k'.repeat(43)}`,
      CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
      CONTROL_PLANE_TOKEN: 't'.repeat(32),
      PLATFORM_OWNERS: ' a, ,b ',
    });
    expect(config).toMatchObject({
      PORT: 13004,
      HOME_AUDIENCE: 'nexus-mail',
      HOME_CLIENTS: ['nexus-mail-admin'],
      PLATFORM_OWNERS: ['a', 'b'],
    });
    expect(() =>
      loadConfig({
        DATABASE_URL: 'postgres://u:p@127.0.0.1:15432/admin',
        HOME_ISSUER: ISSUER,
        HOME_APP_KEY: 'short',
        CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
        CONTROL_PLANE_TOKEN: 't'.repeat(32),
      }),
    ).toThrow('HOME_APP_KEY');
    expect(() => loadConfig({})).toThrow();
  });

  it('extracts bearer tokens and builds a remote verifier', async () => {
    expect(bearerToken('Bearer a.b.c')).toBe('a.b.c');
    expect(bearerToken('Basic x')).toBeNull();
    expect(bearerToken(undefined)).toBeNull();
    expect(
      await tokenVerifier({ HOME_ISSUER: ISSUER, HOME_AUDIENCE: 'a', HOME_CLIENTS: ['c'] })('x.y.z'),
    ).toBeNull();
  });

  it('logs JSON lines', () => {
    const lines: string[] = [];
    const logger = new JsonLogger((line) => lines.push(line));
    logger.log({ event: 'e' }, 'C');
    logger.error('x', 't', 'C');
    logger.warn('w');
    logger.debug('d');
    logger.verbose('v');
    expect(lines.map((line) => (JSON.parse(line) as { level: string }).level)).toEqual([
      'info',
      'error',
      'warn',
      'debug',
      'verbose',
    ]);
    expect(() => {
      new JsonLogger().debug('stdout');
    }).not.toThrow();
  });
});
