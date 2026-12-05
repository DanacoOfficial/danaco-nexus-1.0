// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/upstream.test.ts
// Responsibility:   Implements upstream.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { ControlPlaneClient, HomeClient, UpstreamError } from './upstream.js';

function recorder(...responses: Response[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn((url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = responses.shift();
    return next ? Promise.resolve(next) : Promise.reject(new Error('no response'));
  });
  return { fetch: fetchImpl as unknown as typeof fetch, calls };
}

const DOMAIN = { name: 'example.com', kind: 'custom', organizationId: 'org-a', verified: false };

describe('ControlPlaneClient groups', () => {
  it('lists, creates, changes and deletes groups of a domain', async () => {
    const { fetch, calls } = recorder(
      Response.json([]),
      Response.json({ id: 'l 1' }),
      Response.json({ id: 'l 1' }),
      new Response(null, { status: 204 }),
    );
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    await client.lists('a.example');
    await client.createList('a.example', 'sales', ['x@a.example']);
    await client.setListRecipients('a.example', 'l 1', []);
    await client.deleteList('a.example', 'l 1');
    expect(
      calls.map((call) => `${call.init.method} ${call.url} ${String(call.init.body ?? '')}`.trim()),
    ).toEqual([
      'GET http://cp/v1/domains/a.example/lists',
      'POST http://cp/v1/domains/a.example/lists {"localPart":"sales","recipients":["x@a.example"]}',
      'PUT http://cp/v1/domains/a.example/lists/l%201/recipients {"recipients":[]}',
      'DELETE http://cp/v1/domains/a.example/lists/l%201',
    ]);
  });
});

describe('liveness probes', () => {
  it('reports up for a 2xx answer and down for an error status, a failure or a timeout', async () => {
    const { fetch, calls } = recorder(
      Response.json({ status: 'ok' }),
      new Response(null, { status: 503 }),
      Response.json({ status: 'ok' }),
    );
    const controlPlane = new ControlPlaneClient('http://cp/', 'service', fetch);
    const home = new HomeClient({ issuer: 'https://home.example/', appKey: 'nxa_key' }, fetch);
    expect(await controlPlane.live()).toBe('up');
    expect(await controlPlane.live()).toBe('down');
    expect(await home.live()).toBe('up');
    expect(await home.live()).toBe('down');
    expect(calls.map((call) => call.url)).toEqual([
      'http://cp/health/live',
      'http://cp/health/live',
      'https://home.example/.well-known/openid-configuration',
      'https://home.example/.well-known/openid-configuration',
    ]);
    expect(calls[0]?.init.signal).toBeInstanceOf(AbortSignal);
    expect(calls[0]?.init).not.toHaveProperty('headers');
    const hanging = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
    );
    const slow = new ControlPlaneClient('http://cp', 'service', hanging as unknown as typeof fetch);
    expect(await slow.live(10)).toBe('down');
  });
});

describe('ControlPlaneClient organizations', () => {
  it('lists organizations and their members with the service token', async () => {
    const { fetch, calls } = recorder(
      Response.json([{ id: 'o 1', name: 'Acme' }]),
      Response.json([{ subject: 'u1', mailboxes: [] }]),
    );
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    expect(await client.organizations()).toEqual([{ id: 'o 1', name: 'Acme' }]);
    expect(await client.members('o 1')).toEqual([{ subject: 'u1', mailboxes: [] }]);
    expect(calls.map((call) => call.url)).toEqual([
      'http://cp/v1/organizations',
      'http://cp/v1/organizations/o%201/members',
    ]);
    expect(new Headers(calls[1]?.init.headers).get('authorization')).toBe('Bearer service');
    expect(new ControlPlaneClient('http://cp', 't')).toBeInstanceOf(ControlPlaneClient);
  });
});

describe('ControlPlaneClient retention', () => {
  it('reads and sets the mail retention of an organization', async () => {
    const { fetch, calls } = recorder(
      Response.json({ retentionDays: null }),
      Response.json({ retentionDays: 30 }),
    );
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    expect(await client.retention('o 1')).toEqual({ retentionDays: null });
    expect(await client.setRetention('o 1', 30)).toEqual({ retentionDays: 30 });
    expect(
      calls.map((call) => `${call.init.method} ${call.url} ${String(call.init.body ?? '')}`.trim()),
    ).toEqual([
      'GET http://cp/v1/organizations/o%201/retention',
      'PUT http://cp/v1/organizations/o%201/retention {"retentionDays":30}',
    ]);
  });
});

describe('ControlPlaneClient quarantine', () => {
  it('lists, releases and deletes quarantined messages', async () => {
    const { fetch, calls } = recorder(
      Response.json({ messages: [], failed: 0 }),
      new Response(null, { status: 204 }),
      new Response(null, { status: 204 }),
    );
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    expect(await client.quarantine('o 1', 20)).toEqual({ messages: [], failed: 0 });
    await client.releaseQuarantined('o 1', 'm/1', 'e 1');
    await client.deleteQuarantined('o 1', 'm1', 'e1');
    expect(calls.map((call) => `${call.init.method} ${call.url}`)).toEqual([
      'GET http://cp/v1/organizations/o%201/quarantine?limit=20',
      'POST http://cp/v1/organizations/o%201/quarantine/m%2F1/e%201/release',
      'DELETE http://cp/v1/organizations/o%201/quarantine/m1/e1',
    ]);
  });
});

describe('ControlPlaneClient shared mailboxes', () => {
  it('lists, creates, shares, revokes and deletes shared mailboxes', async () => {
    const { fetch, calls } = recorder(
      Response.json([]),
      Response.json({ id: 's1' }),
      Response.json({ id: 's1' }),
      new Response(null, { status: 204 }),
      new Response(null, { status: 204 }),
    );
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    expect(await client.sharedMailboxes('o 1')).toEqual([]);
    expect(await client.createSharedMailbox('o 1', { localPart: 'biuro', domain: 'a.example' })).toEqual({
      id: 's1',
    });
    await client.grantSharedMailbox('o 1', 's/1', 'ann@a.example', 'read');
    await client.revokeSharedMailbox('o 1', 's1', 'm 1');
    await client.deleteSharedMailbox('o 1', 's1');
    expect(
      calls.map((call) => `${call.init.method} ${call.url} ${String(call.init.body ?? '')}`.trim()),
    ).toEqual([
      'GET http://cp/v1/organizations/o%201/shared-mailboxes',
      'POST http://cp/v1/organizations/o%201/shared-mailboxes {"localPart":"biuro","domain":"a.example"}',
      'PUT http://cp/v1/organizations/o%201/shared-mailboxes/s%2F1/members {"address":"ann@a.example","rights":"read"}',
      'DELETE http://cp/v1/organizations/o%201/shared-mailboxes/s1/members/m%201',
      'DELETE http://cp/v1/organizations/o%201/shared-mailboxes/s1',
    ]);
  });
});

describe('ControlPlaneClient mailboxes', () => {
  it('lists by owner, reads and updates sending', async () => {
    const { fetch, calls } = recorder(
      Response.json([]),
      Response.json({ id: 'm 1' }),
      Response.json({ id: 'm 1' }),
      Response.json({ id: 'm 1' }),
      Response.json({ id: 'm 1' }),
      Response.json({ id: 'm 1' }),
    );
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    await client.setAliases('m 1', ['a@x.example']);
    await client.setLegalHold('m 1', true);
    await client.mailboxesOf('u 1');
    await client.mailbox('m 1');
    await client.setSuspended('m 1', true);
    expect(
      calls.map((call) => `${call.init.method} ${call.url} ${String(call.init.body ?? '')}`.trim()),
    ).toEqual([
      'PUT http://cp/v1/mailboxes/m%201/aliases {"aliases":["a@x.example"]}',
      'PUT http://cp/v1/mailboxes/m%201/legal-hold {"enabled":true}',
      'GET http://cp/v1/mailboxes?owner=u%201',
      'GET http://cp/v1/mailboxes/m%201',
      'PUT http://cp/v1/mailboxes/m%201/suspended {"enabled":true}',
    ]);
  });
});

describe('ControlPlaneClient.trace', () => {
  it('queries by address or Message-ID within the range', async () => {
    const { fetch, calls } = recorder(Response.json([]), Response.json([]));
    const client = new ControlPlaneClient('http://127.0.0.1:13002', 'service', fetch);
    const range = { from: '2026-09-29T00:00:00Z', to: '2026-09-30T00:00:00Z', limit: 10 };
    expect(await client.trace({ ...range, address: 'ewa@a.example' })).toEqual([]);
    await client.trace({ ...range, messageId: '<m@x>' });
    const [byAddress, byMessage] = calls.map((call) => new URL(call.url));
    expect(byAddress?.pathname).toBe('/v1/trace');
    expect(Object.fromEntries(byAddress?.searchParams ?? [])).toEqual({
      from: range.from,
      to: range.to,
      limit: '10',
      address: 'ewa@a.example',
    });
    expect(byMessage?.searchParams.get('messageId')).toBe('<m@x>');
    expect(byMessage?.searchParams.has('address')).toBe(false);
  });
});

describe('ControlPlaneClient.securityEvents', () => {
  it('asks for the range and names the person on whose behalf the portal acts', async () => {
    const events = [
      {
        at: '2026-11-05T10:00:00.000Z',
        event: 'auth.failed',
        remoteIp: '203.0.113.9',
        account: null,
        protocol: 'imap',
        details: {},
      },
    ];
    const { fetch, calls } = recorder(Response.json(events));
    const client = new ControlPlaneClient('http://cp/', 'service', fetch);
    const range = { from: '2026-11-04T10:00:00.000Z', to: '2026-11-05T10:00:00.000Z', limit: 50 };
    expect(await client.securityEvents(range, 'op-1')).toEqual(events);
    const url = new URL(calls[0]?.url ?? '');
    expect(url.pathname).toBe('/v1/security-events');
    expect(Object.fromEntries(url.searchParams)).toEqual({ ...range, limit: '50' });
    const headers = new Headers(calls[0]?.init.headers);
    expect(headers.get('x-nexus-actor')).toBe('op-1');
    expect(headers.get('authorization')).toBe('Bearer service');
  });
});

describe('ControlPlaneClient', () => {
  it('lists, reads and creates domains with the service token', async () => {
    const { fetch, calls } = recorder(
      Response.json([DOMAIN]),
      Response.json(DOMAIN),
      Response.json(DOMAIN, { status: 201 }),
    );
    const client = new ControlPlaneClient('http://127.0.0.1:13002/', 'service', fetch);
    expect(await client.domains()).toEqual([DOMAIN]);
    expect(await client.domain('example.com')).toEqual(DOMAIN);
    expect(await client.createDomain('example.com', 'org-a')).toEqual(DOMAIN);
    expect(calls.map((call) => `${call.init.method} ${call.url}`)).toEqual([
      'GET http://127.0.0.1:13002/v1/domains',
      'GET http://127.0.0.1:13002/v1/domains/example.com',
      'POST http://127.0.0.1:13002/v1/domains',
    ]);
    expect(new Headers(calls[2]?.init.headers).get('authorization')).toBe('Bearer service');
    expect(JSON.parse(calls[2]?.init.body as string)).toEqual({
      name: 'example.com',
      organizationId: 'org-a',
    });
  });

  it('replicates an organization with an idempotent PUT', async () => {
    const { fetch, calls } = recorder(new Response(null, { status: 204 }));
    await new ControlPlaneClient('http://cp', 't', fetch).upsertOrganization('org-a', 'Acme');
    expect(`${calls[0]?.init.method} ${calls[0]?.url}`).toBe('PUT http://cp/v1/organizations/org-a');
    expect(JSON.parse(calls[0]?.init.body as string)).toEqual({ name: 'Acme' });
  });

  it('reports upstream failures with their status', async () => {
    const client = new ControlPlaneClient(
      'http://cp',
      't',
      recorder(new Response(null, { status: 404 })).fetch,
    );
    await expect(client.domain('x')).rejects.toEqual(new UpstreamError('control-plane', 404));
  });

  it('uses the platform fetch by default', () => {
    expect(new ControlPlaneClient('http://cp', 't')).toBeInstanceOf(ControlPlaneClient);
  });
});

describe('HomeClient', () => {
  // `Dostep` of the account contract (plans of 07.10.2026): plan `free` (no assistant), no groups.
  const access = (powod: string | null) => ({
    sub: 'u 1',
    aplikacja: 'nexus-mail',
    dostep: powod === null,
    powod,
    konto_aktywne: powod === null,
    plan: null,
    nexus_active: false,
    nexus_uslugi: [],
    nexus_krotnosc_agenta: 0,
    aplikacje: powod === null ? ['nexus', 'nexus-one', 'nexus-mail'] : [],
    grupa: null,
    email: powod === null ? 'a@example.com' : null,
    email_verified: powod === null,
    name: powod === null ? 'Ania' : null,
  });

  it('asks Home about an account with the application key and maps its state', async () => {
    const { fetch, calls } = recorder(
      Response.json(access(null)),
      Response.json(access('konto_nieaktywne')),
      Response.json(access('konto_nieznane')),
    );
    const home = new HomeClient({ issuer: 'https://home.example', appKey: 'nxa_key' }, fetch);
    expect(await home.user('u 1')).toEqual({
      id: 'u 1',
      email: 'a@example.com',
      displayName: 'Ania',
      status: 'active',
    });
    expect((await home.user('u 1')).status).toBe('disabled');
    expect((await home.user('u 1')).status).toBe('deleted');
    expect(calls[0]?.url).toBe('https://home.example/api/access/accounts/u%201');
    expect(new Headers(calls[0]?.init.headers).get('authorization')).toBe('Bearer nxa_key');
  });

  it('finds the account of an address and reports whether it is active', async () => {
    const { fetch, calls } = recorder(
      Response.json({ sub: 'u1', konto_aktywne: true }),
      Response.json({ sub: 'u2', konto_aktywne: false }),
      new Response(null, { status: 404 }),
    );
    const home = new HomeClient({ issuer: 'https://home.example/', appKey: 'nxa_key' }, fetch);
    expect(await home.findByEmail('a+b@example.com')).toEqual({ id: 'u1', status: 'active' });
    expect(await home.findByEmail('off@example.com')).toEqual({ id: 'u2', status: 'disabled' });
    await expect(home.findByEmail('ghost@example.com')).rejects.toEqual(new UpstreamError('home', 404));
    expect(calls[0]?.url).toBe('https://home.example/api/access/search?email=a%2Bb%40example.com');
    expect(new Headers(calls[0]?.init.headers).get('authorization')).toBe('Bearer nxa_key');
  });

  it('reports a refused key as a failure of Home', async () => {
    const home = new HomeClient(
      { issuer: 'https://home.example', appKey: 'nxa_bad' },
      recorder(new Response(null, { status: 401 })).fetch,
    );
    await expect(home.user('u1')).rejects.toEqual(new UpstreamError('home', 401));
    expect(new HomeClient({ issuer: 'https://home.example', appKey: 'k' })).toBeInstanceOf(HomeClient);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
