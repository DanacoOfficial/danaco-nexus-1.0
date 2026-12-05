// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/upstream.platform.test.ts
// Responsibility:   Implements upstream.platform.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { ControlPlaneClient } from './upstream.js';

function recorder(...responses: Response[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn((url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = responses.shift();
    return next ? Promise.resolve(next) : Promise.reject(new Error('no response'));
  });
  return { fetch: fetchImpl as unknown as typeof fetch, calls };
}

const describeCall = (call: { url: string; init: RequestInit }) =>
  `${call.init.method} ${call.url} ${String(call.init.body ?? '')}`.trim();

describe('ControlPlaneClient domain wizard', () => {
  it('asks for the records, verifies, rotates keys and removes a domain', async () => {
    const { fetch, calls } = recorder(
      Response.json({ records: [], zoneFile: '' }),
      Response.json({ domain: 'a b.example', ready: true, checks: [] }),
      Response.json({ name: 'a b.example' }),
      new Response(null, { status: 204 }),
    );
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    await client.domainDns('a b.example');
    await client.verifyDomain('a b.example');
    await client.rotateDkim('a b.example');
    await client.deleteDomain('a b.example');
    expect(calls.map(describeCall)).toEqual([
      'GET http://cp/v1/domains/a%20b.example/dns',
      'POST http://cp/v1/domains/a%20b.example/verify',
      'POST http://cp/v1/domains/a%20b.example/dkim/rotate',
      'DELETE http://cp/v1/domains/a%20b.example',
    ]);
  });
});

describe('ControlPlaneClient reports', () => {
  it('passes the domain and only the range ends that were given', async () => {
    const { fetch, calls } = recorder(Response.json({}), Response.json({}), Response.json({}));
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    await client.dmarcReport('a.example', { from: '2026-10-01T00:00:00Z', to: '2026-10-02T00:00:00Z' });
    await client.tlsReport('a.example', {});
    await client.dmarcReport('a.example', { to: '2026-10-02T00:00:00Z' });
    const queries = calls.map((call) => ({
      path: new URL(call.url).pathname,
      query: Object.fromEntries(new URL(call.url).searchParams),
    }));
    expect(queries).toEqual([
      {
        path: '/v1/reports/dmarc',
        query: { domain: 'a.example', from: '2026-10-01T00:00:00Z', to: '2026-10-02T00:00:00Z' },
      },
      { path: '/v1/reports/tls', query: { domain: 'a.example' } },
      { path: '/v1/reports/dmarc', query: { domain: 'a.example', to: '2026-10-02T00:00:00Z' } },
    ]);
  });
});

describe('ControlPlaneClient mailboxes, queue and audit', () => {
  it('creates and deletes mailboxes on behalf of the acting person', async () => {
    const { fetch, calls } = recorder(Response.json({ id: 'm1' }), new Response(null, { status: 204 }));
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    const input = { localPart: 'ewa', domain: 'a.example', ownerSubject: 'u1' };
    await client.createMailbox(input, 'admin-1');
    await client.deleteMailbox('m 1', 'admin-1');
    expect(calls.map(describeCall)).toEqual([
      `POST http://cp/v1/mailboxes ${JSON.stringify(input)}`,
      'DELETE http://cp/v1/mailboxes/m%201',
    ]);
    for (const call of calls) {
      expect((call.init.headers as Record<string, string>)['x-nexus-actor']).toBe('admin-1');
      expect((call.init.headers as Record<string, string>)['authorization']).toBe('Bearer service');
    }
  });

  it('reads monitoring and the service audit, lists the queue and cancels a message', async () => {
    const { fetch, calls } = recorder(
      Response.json({ database: 'ok' }),
      Response.json([]),
      Response.json([]),
      Response.json([]),
      new Response(null, { status: 204 }),
    );
    const client = new ControlPlaneClient('http://cp', 'service', fetch);
    await client.monitoring();
    await client.serviceAudit(50);
    await client.serviceAudit(50, 120);
    await client.queue(25);
    await client.cancelQueued('q 1', 'admin-1');
    expect(calls.map(describeCall)).toEqual([
      'GET http://cp/v1/monitoring',
      'GET http://cp/v1/audit?limit=50',
      'GET http://cp/v1/audit?limit=50&before=120',
      'GET http://cp/v1/queue?limit=25',
      'DELETE http://cp/v1/queue/q%201',
    ]);
    expect((calls[4]?.init.headers as Record<string, string>)['x-nexus-actor']).toBe('admin-1');
    expect(calls[0]?.init.headers).not.toHaveProperty('x-nexus-actor');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
