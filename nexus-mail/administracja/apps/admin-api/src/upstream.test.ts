import { describe, expect, it, vi } from 'vitest';
import { AccountsClient, ControlPlaneClient, UpstreamError } from './upstream.js';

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
    const accounts = new AccountsClient({ baseUrl: 'http://acc', clientId: 'c', clientSecret: 's' }, fetch);
    expect(await controlPlane.live()).toBe('up');
    expect(await controlPlane.live()).toBe('down');
    expect(await accounts.live()).toBe('up');
    expect(await accounts.live()).toBe('down');
    expect(calls.map((call) => call.url)).toEqual([
      'http://cp/health/live',
      'http://cp/health/live',
      'http://acc/health/live',
      'http://acc/health/live',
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

describe('AccountsClient everyUser', () => {
  it('reads every page of users', async () => {
    const profile = (id: string) => ({ id });
    const { fetch, calls } = recorder(
      Response.json({ access_token: 't', expires_in: 300 }),
      Response.json({ users: [profile('a'), profile('b')], total: 3 }),
      Response.json({ users: [profile('c')], total: 3 }),
      Response.json({ users: [], total: 5 }),
    );
    const accounts = new AccountsClient({ baseUrl: 'http://acc', clientId: 'c', clientSecret: 's' }, fetch);
    expect((await accounts.everyUser()).map((user) => user.id)).toEqual(['a', 'b', 'c']);
    expect(await accounts.everyUser()).toEqual([]);
    expect(calls.slice(1).map((call) => call.url)).toEqual([
      'http://acc/v1/admin/users?query=&limit=200&offset=0',
      'http://acc/v1/admin/users?query=&limit=200&offset=2',
      'http://acc/v1/admin/users?query=&limit=200&offset=0',
    ]);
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
  it('lists by owner, reads and updates quota and sending', async () => {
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
    await client.setQuota('m 1', 10);
    await client.setSuspended('m 1', true);
    expect(
      calls.map((call) => `${call.init.method} ${call.url} ${String(call.init.body ?? '')}`.trim()),
    ).toEqual([
      'PUT http://cp/v1/mailboxes/m%201/aliases {"aliases":["a@x.example"]}',
      'PUT http://cp/v1/mailboxes/m%201/legal-hold {"enabled":true}',
      'GET http://cp/v1/mailboxes?owner=u%201',
      'GET http://cp/v1/mailboxes/m%201',
      'PUT http://cp/v1/mailboxes/m%201/quota {"quotaBytes":10}',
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

describe('AccountsClient.updatePolicy', () => {
  it('patches the organization with the service token', async () => {
    const { fetch, calls } = recorder(
      Response.json({ access_token: 'svc', expires_in: 300 }),
      Response.json({ id: 'o 1', mfaRequired: true }),
    );
    const client = new AccountsClient({ baseUrl: 'http://acc', clientId: 'c', clientSecret: 's' }, fetch);
    expect(await client.updatePolicy('o 1', { mfaRequired: true })).toEqual({ id: 'o 1', mfaRequired: true });
    expect(`${calls[1]?.init.method} ${calls[1]?.url} ${String(calls[1]?.init.body)}`).toBe(
      'PATCH http://acc/v1/admin/organizations/o%201 {"mfaRequired":true}',
    );
  });
});

describe('AccountsClient', () => {
  const options = {
    baseUrl: 'http://127.0.0.1:13001',
    clientId: 'nexus-admin-service',
    clientSecret: 's'.repeat(32),
  };
  const token = (value: string, expiresIn?: number) =>
    Response.json({
      access_token: value,
      token_type: 'Bearer',
      ...(expiresIn ? { expires_in: expiresIn } : {}),
    });
  const USER = {
    id: 'u1',
    email: 'a@example.com',
    displayName: 'A',
    roles: [],
    organizationId: 'org-a',
    status: 'active',
  };

  it('gets a client-credentials token once and reuses it until shortly before expiry', async () => {
    let now = 0;
    const { fetch, calls } = recorder(
      token('t1', 300),
      Response.json(USER),
      Response.json({ users: [USER], total: 1 }),
      token('t2'),
      new Response(null, { status: 204 }),
    );
    const client = new AccountsClient(options, fetch, () => now);
    expect(await client.user('u1')).toEqual(USER);
    expect(await client.users('a@', 20)).toEqual([USER]);
    now = 241_000;
    await client.disable('u1');
    const tokenCall = calls[0];
    expect(tokenCall?.url).toBe('http://127.0.0.1:13001/oidc/token');
    expect(new Headers(tokenCall?.init.headers).get('authorization')).toBe(
      `Basic ${Buffer.from(`nexus-admin-service:${'s'.repeat(32)}`).toString('base64')}`,
    );
    expect(String(tokenCall?.init.body)).toContain('grant_type=client_credentials');
    expect(String(tokenCall?.init.body)).toContain('resource=urn%3Anexus%3Aaccounts');
    expect(calls[2]?.url).toBe('http://127.0.0.1:13001/v1/admin/users?query=a%40&limit=20');
    expect(new Headers(calls[2]?.init.headers).get('authorization')).toBe('Bearer t1');
    expect(calls.map((call) => call.url)[3]).toBe('http://127.0.0.1:13001/oidc/token');
    expect(`${calls[4]?.init.method} ${calls[4]?.url}`).toBe(
      'POST http://127.0.0.1:13001/v1/admin/users/u1/disable',
    );
  });

  it('lists organizations', async () => {
    const { fetch, calls } = recorder(token('t1', 300), Response.json([{ id: 'org-a', name: 'Acme' }]));
    expect(await new AccountsClient(options, fetch).organizations()).toEqual([{ id: 'org-a', name: 'Acme' }]);
    expect(calls[1]?.url).toBe('http://127.0.0.1:13001/v1/admin/organizations');
  });

  it('fails when the token endpoint refuses the client', async () => {
    const client = new AccountsClient(options, recorder(new Response(null, { status: 401 })).fetch);
    await expect(client.user('u1')).rejects.toEqual(new UpstreamError('accounts', 401));
  });

  it('uses the platform fetch and clock by default', () => {
    expect(new AccountsClient(options)).toBeInstanceOf(AccountsClient);
  });
});
