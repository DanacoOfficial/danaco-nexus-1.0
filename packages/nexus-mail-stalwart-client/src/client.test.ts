// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-client/src/client.test.ts
// Responsibility:   Implements client.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  isSnoozeKeyword,
  LEGAL_HOLD_PERMISSIONS,
  SHARE_RIGHTS,
  snoozeWakeTime,
  spamScore,
  StalwartAdminClient,
  SUSPENDED_PERMISSIONS,
  toMailboxAccount,
} from './client.js';
import { apiPath, authorizationHeader, StalwartError, StalwartTransport } from './transport.js';

type Store = Record<string, Record<string, Record<string, unknown>>>;

/**
 * In-memory stand-in for the Stalwart management API: `x:*` objects with create, update, destroy, get
 * and equality-filtered query, enough to exercise the request shapes of the client.
 */
class FakeStalwart {
  readonly store: Store = {};
  readonly requests: { url: string; authorization: string; body: unknown }[] = [];
  private nextId = 1;
  sessionStatus = 200;
  apiUrl: unknown = 'https://mail.example.com/jmap/';
  failNext: { status?: number; body?: string; network?: boolean } | null = null;
  rejectCreate: Record<string, unknown> | null = null;
  rejectUpdate: Record<string, unknown> | null = null;
  rejectDestroy: Record<string, unknown> | null = null;
  createdExtra: Record<string, unknown> = {};
  omitCreatedId = false;
  methodError: Record<string, unknown> | null = null;
  dropMethod = false;

  seed(type: string, id: string, object: Record<string, unknown>): void {
    (this.store[type] ??= {})[id] = { ...object, id };
  }

  fetch: typeof fetch = (input, init) => {
    const url = String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const body = init?.body ? (JSON.parse(String(init.body)) as unknown) : null;
    this.requests.push({ url, authorization: headers['authorization'] ?? '', body });
    if (this.failNext?.network) {
      this.failNext = null;
      return Promise.reject(new TypeError('fetch failed'));
    }
    if (url.endsWith('/jmap/session')) {
      return Promise.resolve(
        new Response(JSON.stringify({ apiUrl: this.apiUrl }), { status: this.sessionStatus }),
      );
    }
    if (this.failNext) {
      const failure = this.failNext;
      this.failNext = null;
      return Promise.resolve(new Response(failure.body ?? '{}', { status: failure.status ?? 500 }));
    }
    const calls = (body as { methodCalls: [string, Record<string, unknown>, string][] }).methodCalls;
    const responses = calls.map(([method, args, tag]) => {
      if (this.methodError) return ['error', this.methodError, tag];
      if (this.dropMethod) return ['Other/get', {}, tag];
      return [method, this.handle(method, args), tag];
    });
    return Promise.resolve(new Response(JSON.stringify({ methodResponses: responses }), { status: 200 }));
  };

  private handle(method: string, args: Record<string, unknown>): Record<string, unknown> {
    const [type = '', operation] = method.split('/');
    const objects = (this.store[type] ??= {});
    if (operation === 'set') {
      const result: Record<string, Record<string, unknown>> = {};
      for (const [key, value] of Object.entries(
        (args['create'] as Record<string, Record<string, unknown>> | undefined) ?? {},
      )) {
        if (this.rejectCreate) {
          (result['notCreated'] ??= {})[key] = this.rejectCreate;
          continue;
        }
        const id = `id${this.nextId++}`;
        objects[id] = { ...value, id };
        (result['created'] ??= {})[key] = this.omitCreatedId
          ? { ...this.createdExtra }
          : { id, ...this.createdExtra };
      }
      for (const [id, patch] of Object.entries(
        (args['update'] as Record<string, Record<string, unknown>> | undefined) ?? {},
      )) {
        if (this.rejectUpdate) (result['notUpdated'] ??= {})[id] = this.rejectUpdate;
        else objects[id] = { ...objects[id], ...patch };
      }
      for (const id of (args['destroy'] as string[] | undefined) ?? []) {
        if (this.rejectDestroy) (result['notDestroyed'] ??= {})[id] = this.rejectDestroy;
        else if (objects[id]) delete objects[id];
        else (result['notDestroyed'] ??= {})[id] = { type: 'notFound' };
      }
      return result;
    }
    if (operation === 'get') {
      const ids = args['ids'] as string[] | null;
      const list = (ids ?? Object.keys(objects)).map((id) => objects[id]).filter(Boolean);
      return { list };
    }
    const filter = (args['filter'] ?? {}) as Record<string, unknown>;
    const ids = Object.values(objects)
      .filter((object) => Object.entries(filter).every(([key, value]) => object[key] === value))
      .map((object) => object['id']);
    return { ids };
  }
}

function client(
  fake: FakeStalwart,
  auth: ConstructorParameters<typeof StalwartTransport>[0]['auth'] = {
    type: 'basic',
    username: 'admin@example.com',
    password: 'pw',
  },
) {
  return new StalwartAdminClient({
    baseUrl: 'http://127.0.0.1:12080/',
    auth,
    fetch: fake.fetch,
    timeoutMs: 1000,
  });
}

function lastCall(fake: FakeStalwart): [string, Record<string, unknown>] {
  const body = fake.requests.at(-1)!.body as { methodCalls: [string, Record<string, unknown>][] };
  return body.methodCalls[0]!;
}

describe('transport', () => {
  it('builds authorization headers and API paths', () => {
    expect(authorizationHeader({ type: 'bearer', token: 't' })).toBe('Bearer t');
    expect(authorizationHeader({ type: 'basic', username: 'a', password: 'b' })).toBe(
      `Basic ${Buffer.from('a:b').toString('base64')}`,
    );
    expect(apiPath('https://mail.example.com/jmap/')).toBe('/jmap');
    expect(apiPath('/api/')).toBe('/api');
    expect(apiPath('relative')).toBe('/jmap');
  });

  it('reads the API path once from the session and reuses it', async () => {
    const fake = new FakeStalwart();
    fake.apiUrl = 'https://public.example/custom-api/';
    const transport = new StalwartTransport({
      baseUrl: 'http://127.0.0.1:1',
      auth: { type: 'bearer', token: 'k' },
      fetch: fake.fetch,
    });
    await transport.call([['x:Domain/get', { ids: null }]]);
    await transport.call([['x:Domain/get', { ids: null }]]);
    expect(fake.requests.map((request) => request.url)).toEqual([
      'http://127.0.0.1:1/jmap/session',
      'http://127.0.0.1:1/custom-api',
      'http://127.0.0.1:1/custom-api',
    ]);
    expect(fake.requests[1]!.authorization).toBe('Bearer k');
    expect(fake.requests[1]!.body).toMatchObject({
      using: ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'],
      methodCalls: [['x:Domain/get', { ids: null }, 'c0']],
    });
  });

  it('falls back to /jmap when the session has no usable apiUrl', async () => {
    const fake = new FakeStalwart();
    fake.apiUrl = 42;
    const transport = new StalwartTransport({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 'k' },
      fetch: fake.fetch,
    });
    await transport.call([['x:Domain/get', {}]]);
    expect(fake.requests[1]!.url).toBe('http://h/jmap');
    const failing = new FakeStalwart();
    failing.sessionStatus = 404;
    const second = new StalwartTransport({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 'k' },
      fetch: failing.fetch,
    });
    await second.call([['x:Domain/get', {}]]);
    expect(failing.requests[1]!.url).toBe('http://h/jmap');
  });

  it('maps authentication, HTTP, protocol and network failures to typed errors', async () => {
    const fake = new FakeStalwart();
    const transport = new StalwartTransport({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 'k' },
      fetch: fake.fetch,
    });
    fake.sessionStatus = 401;
    await expect(transport.call([])).rejects.toMatchObject({ type: 'unauthorized', status: 401 });
    fake.sessionStatus = 200;
    fake.failNext = { status: 403 };
    await expect(transport.call([])).rejects.toMatchObject({ type: 'unauthorized', status: 403 });
    fake.failNext = { status: 503 };
    await expect(transport.call([])).rejects.toMatchObject({ type: 'http', status: 502 });
    fake.failNext = { status: 400 };
    await expect(transport.call([])).rejects.toMatchObject({ type: 'http', status: 400 });
    fake.failNext = { status: 200, body: 'not json' };
    await expect(transport.call([])).rejects.toMatchObject({ type: 'protocol' });
    fake.failNext = { status: 200, body: '{}' };
    await expect(transport.call([])).rejects.toMatchObject({ type: 'protocol' });
    fake.failNext = { network: true };
    await expect(transport.call([])).rejects.toMatchObject({
      type: 'network',
      connectionLost: true,
      status: 503,
    });
    const broken = new StalwartTransport({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 'k' },
      fetch: () => Promise.reject('down'),
    });
    await expect(broken.call([])).rejects.toThrow('Mail server unreachable: down');
  });

  it('turns a method-level error into an exception for the whole batch', async () => {
    const fake = new FakeStalwart();
    const transport = new StalwartTransport({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 'k' },
      fetch: fake.fetch,
    });
    fake.methodError = { type: 'forbidden', description: 'no rights' };
    await expect(transport.call([['x:Domain/get', {}]])).rejects.toMatchObject({
      type: 'forbidden',
      status: 403,
      message: 'Mail server rejected the call: no rights',
    });
    fake.methodError = {};
    await expect(transport.call([['x:Domain/get', {}]])).rejects.toMatchObject({
      type: 'serverFail',
      status: 502,
    });
  });

  it('exposes error classification helpers', () => {
    expect(new StalwartError('m', 'primaryKeyViolation').isAlreadyExists).toBe(true);
    expect(new StalwartError('m', 'alreadyExists').isAlreadyExists).toBe(true);
    expect(new StalwartError('m', 'notFound').isNotFound).toBe(true);
    expect(new StalwartError('m', 'other').isNotFound).toBe(false);
  });
});

describe('generic operations', () => {
  it('reports missing method responses and missing created ids', async () => {
    const fake = new FakeStalwart();
    fake.dropMethod = true;
    await expect(client(fake).invoke('x:Domain/get', {})).rejects.toMatchObject({ type: 'protocol' });
    fake.dropMethod = false;
    fake.omitCreatedId = true;
    await expect(client(fake).create('x:Domain', { name: 'a' })).rejects.toMatchObject({ type: 'protocol' });
  });

  it('describes write failures with status and fields', async () => {
    const fake = new FakeStalwart();
    const admin = client(fake);
    fake.rejectCreate = { type: 'primaryKeyViolation', properties: ['email'] };
    await expect(admin.create('x:Account', {})).rejects.toMatchObject({
      status: 409,
      properties: ['email'],
      message: 'Could not create x:Account: primaryKeyViolation (fields: email)',
    });
    fake.rejectCreate = { type: 'invalidProperties', description: 'bad' };
    await expect(admin.create('x:Account', {})).rejects.toMatchObject({
      status: 422,
      message: 'Could not create x:Account: bad',
    });
    fake.rejectCreate = 'broken' as unknown as Record<string, unknown>;
    await expect(admin.create('x:Account', {})).rejects.toMatchObject({ type: 'serverFail' });
    fake.rejectCreate = null;
    fake.rejectUpdate = { type: 'notFound' };
    await expect(admin.update('x:Account', 'x', {})).rejects.toMatchObject({ status: 404 });
    fake.rejectUpdate = null;
    fake.rejectDestroy = { type: 'forbidden' };
    await expect(admin.destroy('x:Account', ['x'])).rejects.toMatchObject({ type: 'forbidden' });
  });

  it('treats destroying a missing object as success and skips empty destroys', async () => {
    const fake = new FakeStalwart();
    await client(fake).destroy('x:Account', ['ghost']);
    const before = fake.requests.length;
    await client(fake).destroy('x:Account', []);
    expect(fake.requests.length).toBe(before);
  });

  it('reads singletons and fails when they are absent', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:SystemSettings', 'singleton', { defaultHostname: 'mail.example.com' });
    expect(await client(fake).singleton('x:SystemSettings')).toMatchObject({
      defaultHostname: 'mail.example.com',
    });
    await expect(client(fake).singleton('x:Http')).rejects.toMatchObject({ type: 'notFound' });
  });

  it('returns an empty list when a query matches nothing or the list is malformed', async () => {
    const fake = new FakeStalwart();
    expect(await client(fake).query('x:Account', { name: 'none' })).toEqual([]);
    fake.seed('x:Account', 'a1', { name: 'n' });
    const original = fake.fetch;
    fake.fetch = (input, init) =>
      String(input).endsWith('/jmap')
        ? Promise.resolve(
            new Response(JSON.stringify({ methodResponses: [['x:Account/get', { list: 'oops' }, 'c0']] })),
          )
        : original(input, init);
    expect(await client(fake).get('x:Account', ['a1'])).toEqual([]);
  });
});

describe('domains and accounts', () => {
  it('resolves and caches domain ids', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:Domain', 'd1', { name: 'example.com', isEnabled: true });
    fake.seed('x:Domain', 'd2', { name: 'example.net', isEnabled: false });
    const admin = client(fake);
    expect(await admin.domainId(' Example.com ')).toBe('d1');
    const count = fake.requests.length;
    expect(await admin.domainId('example.com')).toBe('d1');
    expect(fake.requests.length).toBe(count);
    await expect(admin.domainId('missing.example')).rejects.toMatchObject({ type: 'notFound', status: 404 });
    expect(await admin.listDomains()).toEqual([
      { id: 'd1', name: 'example.com', enabled: true },
      { id: 'd2', name: 'example.net', enabled: false },
    ]);
  });

  it('creates and deletes domains managed by the control plane', async () => {
    const fake = new FakeStalwart();
    const admin = client(fake);
    const id = await admin.createDomain('customer.example', {
      directoryId: 'dir1',
      reportAddress: 'dmarc@customer.example',
    });
    expect(fake.store['x:Domain']![id]).toMatchObject({
      directoryId: 'dir1',
      reportAddressUri: 'mailto:dmarc@customer.example',
      dkimManagement: { '@type': 'Manual' },
    });
    await admin.createDomain('plain.example');
    expect(
      Object.values(fake.store['x:Domain']!).find((domain) => domain['name'] === 'plain.example'),
    ).toMatchObject({ directoryId: null, reportAddressUri: null });
    await admin.deleteDomain('customer.example');
    expect(fake.store['x:Domain']![id]).toBeUndefined();
  });

  it('creates users with password and description, and without them', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:Domain', 'd1', { name: 'example.com' });
    const admin = client(fake);
    const id = await admin.createUser({
      name: 'jan',
      domain: 'example.com',
      password: 'secret',
      description: 'x'.repeat(300),
      admin: true,
    });
    expect(fake.store['x:Account']![id]).toMatchObject({
      '@type': 'User',
      domainId: 'd1',
      credentials: { '0': { '@type': 'Password', secret: 'secret' } },
      quotas: {},
      roles: { '@type': 'Admin' },
      locale: 'pl-PL',
      timeZone: 'Europe/Warsaw',
    });
    expect((fake.store['x:Account']![id]!['description'] as string).length).toBe(200);
    const other = await admin.createUser({
      name: 'ola',
      domain: 'example.com',
      locale: 'en-US',
      timeZone: 'UTC',
    });
    expect(fake.store['x:Account']![other]).toMatchObject({
      credentials: {},
      quotas: {},
      roles: { '@type': 'User' },
      locale: 'en-US',
      timeZone: 'UTC',
    });
    expect(fake.store['x:Account']![other]!['description']).toBeUndefined();
  });

  it('finds accounts by name within a domain and maps them', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:Domain', 'd1', { name: 'example.com' });
    fake.seed('x:Account', 'a1', {
      name: 'Jan',
      domainId: 'd1',
      emailAddress: 'jan@example.com',
      usedDiskQuota: 10,
      quotas: { maxDiskQuota: 100 },
      permissions: { '@type': 'Merge', disabledPermissions: { emailSend: true } },
      aliases: { '0': { name: 'j', domainId: 'd1', enabled: false } },
    });
    const admin = client(fake);
    fake.store['x:Account']!['a1']!['name'] = 'Jan';
    const found = await admin.account('a1');
    expect(found).toEqual({
      id: 'a1',
      name: 'Jan',
      domainId: 'd1',
      emailAddress: 'jan@example.com',
      usedBytes: 10,
      quotaBytes: 100,
      suspended: true,
      deletionBlocked: false,
      aliases: [{ name: 'j', domainId: 'd1', enabled: false }],
    });
    expect(await admin.account('missing')).toBeNull();
    expect(await admin.findAccount('nobody', 'example.com')).toBeNull();
    fake.seed('x:Account', 'a2', { name: 'ola', domainId: 'd1' });
    expect(await admin.findAccount('ola', 'example.com')).toMatchObject({
      id: 'a2',
      quotaBytes: 0,
      suspended: false,
      aliases: [],
    });
  });

  it('maps sparse account records defensively', () => {
    expect(toMailboxAccount({ aliases: { '0': 'bad' }, quotas: 5, permissions: null })).toEqual({
      id: '',
      name: '',
      domainId: '',
      emailAddress: '',
      usedBytes: 0,
      quotaBytes: 0,
      suspended: false,
      deletionBlocked: false,
      aliases: [{ name: '', domainId: '', enabled: true }],
    });
  });

  it('reports blocked deletion only when every destroy permission is withdrawn', () => {
    const withdrawn = Object.fromEntries(LEGAL_HOLD_PERMISSIONS.map((permission) => [permission, true]));
    const held = toMailboxAccount({ permissions: { '@type': 'Merge', disabledPermissions: withdrawn } });
    expect(held).toMatchObject({ deletionBlocked: true, suspended: false });
    const partial = toMailboxAccount({
      permissions: { '@type': 'Merge', disabledPermissions: { jmapEmailDestroy: true } },
    });
    expect(partial.deletionBlocked).toBe(false);
  });

  it('changes password, aliases, suspension and deletes accounts', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:Domain', 'd1', { name: 'example.com' });
    fake.seed('x:Account', 'a1', { name: 'jan', domainId: 'd1' });
    const admin = client(fake);
    await admin.setPassword('a1', 'new');
    expect(fake.store['x:Account']!['a1']!['credentials']).toEqual({
      '0': { '@type': 'Password', secret: 'new' },
    });
    await admin.setAliases('a1', [
      { name: 'jn', domain: 'example.com' },
      { name: 'kontakt', domain: 'example.com', description: 'Kontakt' },
    ]);
    expect(fake.store['x:Account']!['a1']!['aliases']).toEqual({
      '0': { name: 'jn', domainId: 'd1', enabled: true, description: null },
      '1': { name: 'kontakt', domainId: 'd1', enabled: true, description: 'Kontakt' },
    });
    await admin.suspend('a1');
    const permissions = fake.store['x:Account']!['a1']!['permissions'] as {
      disabledPermissions: Record<string, true>;
    };
    expect(Object.keys(permissions.disabledPermissions)).toEqual([...SUSPENDED_PERMISSIONS]);
    await admin.resume('a1');
    expect(fake.store['x:Account']!['a1']!['permissions']).toEqual({ '@type': 'Inherit' });
    await admin.deleteAccount('a1');
    expect(fake.store['x:Account']!['a1']).toBeUndefined();
  });

  it('withdraws exactly the permissions that suspension and legal hold need together', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:Account', 'a1', { name: 'jan', domainId: 'd1' });
    const admin = client(fake);
    const withdrawn = () =>
      Object.keys(
        (fake.store['x:Account']!['a1']!['permissions'] as { disabledPermissions: Record<string, true> })
          .disabledPermissions,
      );
    await admin.setRestrictions('a1', { suspended: false, legalHold: true });
    expect(withdrawn()).toEqual([...LEGAL_HOLD_PERMISSIONS]);
    await admin.setRestrictions('a1', { suspended: true, legalHold: true });
    expect(new Set(withdrawn())).toEqual(new Set([...SUSPENDED_PERMISSIONS, ...LEGAL_HOLD_PERMISSIONS]));
    await admin.setRestrictions('a1', { suspended: true, legalHold: false });
    expect(withdrawn()).toEqual([...SUSPENDED_PERMISSIONS]);
    await admin.setRestrictions('a1', { suspended: false, legalHold: false });
    expect(fake.store['x:Account']!['a1']!['permissions']).toEqual({ '@type': 'Inherit' });
  });

  it('creates shared-mailbox groups and assigns members', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:Domain', 'd1', { name: 'example.com' });
    const admin = client(fake);
    const group = await admin.createGroup({
      name: 'biuro',
      domain: 'example.com',
      description: 'Biuro',
    });
    expect(fake.store['x:Account']![group]).toMatchObject({
      '@type': 'Group',
      roles: { '@type': 'Default' },
      quotas: {},
      description: 'Biuro',
    });
    const bare = await admin.createGroup({ name: 'zespol', domain: 'example.com' });
    expect(fake.store['x:Account']![bare]).toMatchObject({ quotas: {} });
    await admin.setGroupMembers('u1', [group, bare]);
    expect(lastCall(fake)[1]).toEqual({
      update: { u1: { memberGroupIds: { [group]: true, [bare]: true } } },
    });
  });

  it('manages distribution lists', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:Domain', 'd1', { name: 'example.com' });
    const admin = client(fake);
    const list = await admin.createMailingList('zarzad', 'example.com', ['a@example.com'], 'Zarząd');
    expect(fake.store['x:MailingList']![list]).toMatchObject({
      recipients: { 'a@example.com': true },
      description: 'Zarząd',
    });
    const other = await admin.createMailingList('all', 'example.com', []);
    expect(fake.store['x:MailingList']![other]!['description']).toBeNull();
    await admin.setMailingListRecipients(list, ['b@example.com']);
    expect(fake.store['x:MailingList']![list]!['recipients']).toEqual({ 'b@example.com': true });
    await admin.deleteMailingList(list);
    expect(fake.store['x:MailingList']![list]).toBeUndefined();
  });
});

describe('credentials, lookups, actions, DKIM and queue', () => {
  it('creates and revokes app passwords with the account credentials or a token', async () => {
    const fake = new FakeStalwart();
    fake.createdExtra = { secret: 'app_secret' };
    const admin = client(fake);
    const created = await admin.createAppPassword(
      { username: 'jan@example.com', password: 'pw' },
      'Thunderbird'.repeat(20),
    );
    expect(created).toEqual({ id: expect.any(String) as string, secret: 'app_secret' });
    expect(fake.requests.at(-1)!.authorization).toBe(
      `Basic ${Buffer.from('jan@example.com:pw').toString('base64')}`,
    );
    expect((lastCall(fake)[1]['create'] as { new: { description: string } }).new.description.length).toBe(
      100,
    );
    await admin.createAppPassword({ token: 'jwt' }, 'Phone');
    expect(fake.requests.at(-1)!.authorization).toBe('Bearer jwt');
    await admin.revokeAppPassword({ token: 'jwt' }, created.id);
    await admin.revokeAppPassword({ username: 'jan@example.com', password: 'pw' }, 'missing');
    fake.createdExtra = {};
    await expect(admin.createAppPassword({ token: 'jwt' }, 'x')).rejects.toMatchObject({ type: 'protocol' });
  });

  it('keeps lookup lists idempotent', async () => {
    const fake = new FakeStalwart();
    const admin = client(fake);
    await admin.addLookupKey('new-accounts', 'jan@example.com');
    await admin.addLookupKey('new-accounts', 'jan@example.com');
    fake.seed('x:MemoryLookupKey', 'other', { namespace: 'other', key: 'jan@example.com' });
    expect(await admin.lookupKeys('new-accounts')).toEqual([
      { id: expect.any(String) as string, key: 'jan@example.com' },
    ]);
    fake.rejectCreate = { type: 'primaryKeyViolation' };
    await admin.addLookupKey('new-accounts', 'ola@example.com');
    fake.rejectCreate = { type: 'invalidProperties' };
    await expect(admin.addLookupKey('new-accounts', 'ewa@example.com')).rejects.toMatchObject({
      type: 'invalidProperties',
    });
    fake.rejectCreate = null;
    await admin.removeLookupKey('new-accounts', 'jan@example.com');
    expect(await admin.lookupKeys('new-accounts')).toEqual([]);
  });

  it('triggers server actions', async () => {
    const fake = new FakeStalwart();
    const admin = client(fake);
    await admin.reloadLookupStores();
    await admin.reloadSettings();
    await admin.reloadCertificates();
    expect(Object.values(fake.store['x:Action']!).map((action) => action['@type'])).toEqual([
      'ReloadLookupStores',
      'ReloadSettings',
      'ReloadTlsCertificates',
    ]);
  });

  it('manages DKIM keys of a domain', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:Domain', 'd1', { name: 'example.com' });
    fake.seed('x:DkimSignature', 'k0', {
      '@type': 'Dkim1RsaSha256',
      selector: 'old',
      stage: 'retired',
      domainId: 'd1',
      publicKey: 'MIIB',
    });
    fake.seed('x:DkimSignature', 'k9', {
      '@type': 'Dkim1RsaSha256',
      selector: 'foreign',
      stage: 'active',
      domainId: 'd2',
    });
    const admin = client(fake);
    const id = await admin.createDkimKey({
      domain: 'example.com',
      selector: 'e1',
      algorithm: 'ed25519-sha256',
      privateKeyPem: 'PEM',
      stage: 'pending',
    });
    const rsa = await admin.createDkimKey({
      domain: 'example.com',
      selector: 'r1',
      algorithm: 'rsa-sha256',
      privateKeyPem: 'PEM',
      stage: 'active',
    });
    expect(fake.store['x:DkimSignature']![id]).toMatchObject({
      '@type': 'Dkim1Ed25519Sha256',
      privateKey: { '@type': 'Text', secret: 'PEM' },
    });
    expect(fake.store['x:DkimSignature']![rsa]!['@type']).toBe('Dkim1RsaSha256');
    await admin.setDkimStage(id, 'active');
    const keys = await admin.listDkimKeys('example.com');
    expect(keys).toEqual(
      expect.arrayContaining([
        { id: 'k0', selector: 'old', stage: 'retired', algorithm: 'rsa-sha256', dnsPublicKey: 'MIIB' },
        { id, selector: 'e1', stage: 'active', algorithm: 'ed25519-sha256', dnsPublicKey: '' },
      ]),
    );
    expect(keys.some((key) => key.selector === 'foreign')).toBe(false);
    await admin.deleteDkimKey('k0');
    expect(fake.store['x:DkimSignature']!['k0']).toBeUndefined();
  });

  it('lists and cancels queued messages', async () => {
    const fake = new FakeStalwart();
    fake.seed('x:QueuedMessage', 'q1', {
      returnPath: 'a@example.com',
      size: 10,
      createdAt: '2026-09-29T00:00:00Z',
      nextRetry: '2026-09-29T01:00:00Z',
      recipients: { 'b@x.test': {} },
    });
    fake.seed('x:QueuedMessage', 'q2', {});
    const admin = client(fake);
    expect(await admin.queuedMessages()).toEqual([
      {
        id: 'q1',
        returnPath: 'a@example.com',
        size: 10,
        createdAt: '2026-09-29T00:00:00Z',
        nextRetry: '2026-09-29T01:00:00Z',
        recipients: { 'b@x.test': {} },
      },
      { id: 'q2', returnPath: '', size: 0, createdAt: '', nextRetry: null, recipients: {} },
    ]);
    await admin.cancelQueuedMessage('q1');
    expect(fake.store['x:QueuedMessage']!['q1']).toBeUndefined();
  });

  it('destroys old messages of an account in batches with the mail capability', async () => {
    const mail = new Map<string, string>([
      ['m1', '2026-01-01T00:00:00Z'],
      ['m2', '2026-01-02T00:00:00Z'],
      ['m3', '2026-01-03T00:00:00Z'],
      ['m4', '2026-09-01T00:00:00Z'],
    ]);
    const bodies: { using: string[]; methodCalls: [string, Record<string, unknown>][] }[] = [];
    const fetchDouble: typeof fetch = (input, init) => {
      if (String(input).endsWith('/jmap/session')) return Promise.resolve(new Response('{}'));
      const body = JSON.parse(String(init?.body)) as (typeof bodies)[number];
      bodies.push(body);
      const [method, args] = body.methodCalls[0]!;
      if (method === 'Email/query') {
        const before = (args['filter'] as { before: string }).before;
        const ids = [...mail].filter(([, at]) => at < before).map(([id]) => id);
        return Promise.resolve(
          Response.json({
            methodResponses: [[method, { ids: ids.slice(0, Number(args['limit'])) }, 'c0']],
          }),
        );
      }
      const destroy = args['destroy'] as string[];
      const notDestroyed: Record<string, unknown> = {};
      for (const id of destroy) {
        if (id === 'm2') notDestroyed[id] = { type: 'notFound' };
        mail.delete(id);
      }
      return Promise.resolve(Response.json({ methodResponses: [[method, { notDestroyed }, 'c0']] }));
    };
    const admin = new StalwartAdminClient({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 't' },
      fetch: fetchDouble,
    });
    expect(await admin.destroyEmailsBefore('a1', new Date('2026-06-01T00:00:00Z'), 2)).toBe(2);
    expect([...mail.keys()]).toEqual(['m4']);
    expect(bodies[0]!.using).toContain('urn:ietf:params:jmap:mail');
    expect(bodies[0]!.methodCalls[0]![1]).toEqual({
      accountId: 'a1',
      filter: { before: '2026-06-01T00:00:00.000Z' },
      limit: 2,
    });
    expect(bodies[1]!.methodCalls[0]).toEqual([
      'Email/set',
      { accountId: 'a1', destroy: ['m1', 'm2'] },
      'c0',
    ]);
    expect(await admin.destroyEmailsBefore('a1', new Date('2026-06-01T00:00:00Z'), 2)).toBe(0);
  });

  it('stops destroying messages when the server refuses or repeats itself', async () => {
    let refuse: boolean | null = true;
    const fetchDouble: typeof fetch = (input, init) => {
      if (String(input).endsWith('/jmap/session')) return Promise.resolve(new Response('{}'));
      const [method] = (JSON.parse(String(init?.body)) as { methodCalls: [string][] }).methodCalls[0]!;
      const answer =
        method === 'Email/query'
          ? refuse === null
            ? {}
            : { ids: ['m1'] }
          : { notDestroyed: refuse ? { m1: { type: 'forbidden', description: 'denied' } } : {} };
      return Promise.resolve(Response.json({ methodResponses: [[method, answer, 'c0']] }));
    };
    const admin = new StalwartAdminClient({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 't' },
      fetch: fetchDouble,
    });
    await expect(admin.destroyEmailsBefore('a1', new Date(), 10)).rejects.toMatchObject({
      type: 'forbidden',
    });
    refuse = false;
    await expect(admin.destroyEmailsBefore('a1', new Date(), 10)).rejects.toMatchObject({ type: 'protocol' });
    refuse = null;
    expect(await admin.destroyEmailsBefore('a1', new Date(), 10)).toBe(0);
  });

  it('reads the wake-up time of a snoozed message whatever the case of its keyword', () => {
    expect(snoozeWakeTime(['$seen', '$snoozed', '$snooze-20261012T0800Z'])).toEqual(
      new Date('2026-10-12T08:00:00Z'),
    );
    expect(snoozeWakeTime(['$SNOOZE-20261012t0800z', '$snooze-20261011T2230Z'])).toEqual(
      new Date('2026-10-11T22:30:00Z'),
    );
    expect(snoozeWakeTime(['$snoozed', '$snooze-soon'])).toBeNull();
    expect(isSnoozeKeyword('$Snoozed')).toBe(true);
    expect(isSnoozeKeyword('$pinned')).toBe(false);
  });

  it('moves due snoozed messages to the Inbox as unread and leaves the others', async () => {
    const updates: Record<string, Record<string, unknown>>[] = [];
    const fetchDouble: typeof fetch = (input, init) => {
      if (String(input).endsWith('/jmap/session')) return Promise.resolve(new Response('{}'));
      const calls = (JSON.parse(String(init?.body)) as { methodCalls: [string, Record<string, unknown>][] })
        .methodCalls;
      const answer = (method: string, args: Record<string, unknown>): Record<string, unknown> => {
        if (method === 'Mailbox/get')
          return {
            list: [
              { id: 'S', name: 'snoozed', parentId: null },
              { id: 'I', name: 'Inbox', parentId: null },
            ],
          };
        if (method === 'Mailbox/query') return { ids: ['I'] };
        if (method === 'Email/query') return { ids: ['m1', 'm2', 'm3'] };
        if (method === 'Email/get')
          return {
            list: [
              { id: 'm1', keywords: { $seen: true, $snoozed: true, '$snooze-20261011T0800Z': true } },
              { id: 'm2', keywords: { $snoozed: true, '$snooze-20261012T0800Z': true } },
              { id: 'm3', keywords: { $seen: true } },
            ],
          };
        updates.push(args['update'] as Record<string, Record<string, unknown>>);
        return {};
      };
      return Promise.resolve(
        Response.json({
          methodResponses: calls.map(([method, args], index) => [method, answer(method, args), `c${index}`]),
        }),
      );
    };
    const admin = new StalwartAdminClient({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 't' },
      fetch: fetchDouble,
    });
    expect(await admin.wakeSnoozedEmails('a1', new Date('2026-10-11T12:00:00Z'), 50)).toBe(1);
    expect(updates).toEqual([
      {
        m1: {
          'mailboxIds/S': null,
          'mailboxIds/I': true,
          'keywords/$seen': null,
          'keywords/$snoozed': null,
          'keywords/$snooze-20261011T0800Z': null,
        },
      },
    ]);
  });

  it('accepts an existing transport', () => {
    const transport = new StalwartTransport({ baseUrl: 'http://h', auth: { type: 'bearer', token: 't' } });
    expect(new StalwartAdminClient(transport).transport).toBe(transport);
  });
});

describe('quarantine', () => {
  interface Message {
    mailboxIds: Record<string, true>;
    keywords: Record<string, true>;
    from?: { email: string }[];
    subject?: string;
    receivedAt: string;
    spam?: string;
  }

  function asUpdate(value: unknown): Record<string, Record<string, unknown>> {
    return (value ?? {}) as Record<string, Record<string, unknown>>;
  }

  function mailServer(options: { roles?: Record<string, string>; refuse?: boolean } = {}) {
    const roles = options.roles ?? { junk: 'J', inbox: 'I' };
    const mail = new Map<string, Message>([
      [
        'e1',
        {
          mailboxIds: { J: true },
          keywords: { $junk: true },
          from: [{ email: 'spam@bad.example' }],
          subject: 'Win',
          receivedAt: '2026-09-01T00:00:00Z',
          spam: ' Yes, score=7.35',
        },
      ],
      ['e2', { mailboxIds: { J: true }, keywords: {}, receivedAt: '2026-09-02T00:00:00Z' }],
      ['e3', { mailboxIds: { I: true }, keywords: {}, receivedAt: '2026-09-03T00:00:00Z' }],
    ]);
    const bodies: { using: string[]; methodCalls: [string, Record<string, unknown>, string][] }[] = [];
    const fetchDouble: typeof fetch = (input, init) => {
      if (String(input).endsWith('/jmap/session')) return Promise.resolve(new Response('{}'));
      const body = JSON.parse(String(init?.body)) as (typeof bodies)[number];
      bodies.push(body);
      let ids: string[] = [];
      const methodResponses = body.methodCalls.map(([method, args, tag]) => {
        if (method === 'Mailbox/query') {
          const role = (args['filter'] as { role: string }).role;
          return [method, roles[role] ? { ids: [roles[role]] } : {}, tag];
        }
        if (method === 'Email/query') {
          const folder = (args['filter'] as { inMailbox: string }).inMailbox;
          ids = [...mail]
            .filter(([, message]) => message.mailboxIds[folder])
            .sort(([, a], [, b]) => b.receivedAt.localeCompare(a.receivedAt))
            .map(([id]) => id)
            .slice(0, Number(args['limit']));
          return [method, { ids }, tag];
        }
        if (method === 'Email/get') {
          const wanted = (args['ids'] as string[] | undefined) ?? ids;
          const list = wanted
            .filter((id) => mail.has(id))
            .map((id) => {
              const message = mail.get(id)!;
              return {
                id,
                mailboxIds: message.mailboxIds,
                from: message.from ?? null,
                subject: message.subject ?? null,
                receivedAt: message.receivedAt,
                'header:X-Spam-Score:asText': message.spam ?? null,
                'header:X-Spam-Status:asText': message.spam === undefined ? null : 'Yes',
              };
            });
          return [method, { list }, tag];
        }
        const update = asUpdate(args['update']);
        const destroy = (args['destroy'] as string[] | undefined) ?? [];
        const failure = { type: 'forbidden', description: 'denied' };
        if (options.refuse) {
          return [
            method,
            {
              notUpdated: Object.fromEntries(Object.keys(update).map((id) => [id, failure])),
              notDestroyed: Object.fromEntries(destroy.map((id) => [id, failure])),
            },
            tag,
          ];
        }
        for (const [id, patch] of Object.entries(update)) {
          const message = mail.get(id)!;
          message.mailboxIds = patch['mailboxIds'] as Record<string, true>;
          delete message.keywords['$junk'];
          message.keywords['$notjunk'] = true;
        }
        for (const id of destroy) mail.delete(id);
        return [method, {}, tag];
      });
      return Promise.resolve(Response.json({ methodResponses }));
    };
    const admin = new StalwartAdminClient({
      baseUrl: 'http://h',
      auth: { type: 'bearer', token: 't' },
      fetch: fetchDouble,
    });
    return { admin, mail, bodies };
  }

  it('lists the Junk folder newest first with headers only', async () => {
    const { admin, bodies } = mailServer();
    expect(await admin.listJunkEmails('a1', 10)).toEqual([
      { id: 'e2', from: '', subject: '', receivedAt: '2026-09-02T00:00:00Z', spamScore: null },
      {
        id: 'e1',
        from: 'spam@bad.example',
        subject: 'Win',
        receivedAt: '2026-09-01T00:00:00Z',
        spamScore: 7.35,
      },
    ]);
    const listing = bodies[1]!;
    expect(listing.using).toContain('urn:ietf:params:jmap:mail');
    const properties = listing.methodCalls[1]![1]['properties'] as string[];
    expect(properties).not.toContain('bodyValues');
    expect(properties).not.toContain('preview');
    expect(await admin.listJunkEmails('a1', 1)).toHaveLength(1);
  });

  it('treats an account without a Junk folder as having an empty quarantine', async () => {
    const { admin } = mailServer({ roles: {} });
    expect(await admin.listJunkEmails('a1', 10)).toEqual([]);
    await expect(admin.releaseJunkEmail('a1', 'e1')).rejects.toMatchObject({ type: 'notFound', status: 404 });
  });

  it('releases a quarantined message into the Inbox as not junk', async () => {
    const { admin, mail } = mailServer();
    await admin.releaseJunkEmail('a1', 'e1');
    expect(mail.get('e1')).toMatchObject({ mailboxIds: { I: true }, keywords: { $notjunk: true } });
    expect(mail.get('e1')!.keywords['$junk']).toBeUndefined();
    await expect(admin.releaseJunkEmail('a1', 'e1')).rejects.toMatchObject({ status: 404 });
    await expect(admin.releaseJunkEmail('a1', 'missing')).rejects.toMatchObject({ status: 404 });
  });

  it('refuses to release without an Inbox or when the server refuses', async () => {
    await expect(
      mailServer({ roles: { junk: 'J' } }).admin.releaseJunkEmail('a1', 'e1'),
    ).rejects.toMatchObject({ type: 'notFound' });
    await expect(mailServer({ refuse: true }).admin.releaseJunkEmail('a1', 'e1')).rejects.toMatchObject({
      type: 'forbidden',
    });
  });

  it('destroys only quarantined messages', async () => {
    const { admin, mail } = mailServer();
    await admin.destroyJunkEmail('a1', 'e2');
    expect(mail.has('e2')).toBe(false);
    await expect(admin.destroyJunkEmail('a1', 'e3')).rejects.toMatchObject({ status: 404 });
    expect(mail.has('e3')).toBe(true);
    await expect(mailServer({ refuse: true }).admin.destroyJunkEmail('a1', 'e1')).rejects.toMatchObject({
      type: 'forbidden',
    });
  });

  it('reads the spam score from the score header, then from the status header', () => {
    expect(spamScore('ham, score=-2.30', 'No')).toBe(-2.3);
    expect(spamScore(null, 'No, score=-1.5')).toBe(-1.5);
    expect(spamScore('spam', 'Yes')).toBeNull();
    expect(spamScore(null, null)).toBeNull();
  });
});

describe('shared folders', () => {
  it('shares every folder of the account with the share capability and withdraws the rights', async () => {
    const fake = new FakeStalwart();
    fake.seed('Mailbox', 'm1', { name: 'Inbox' });
    fake.seed('Mailbox', 'm2', { name: 'Sent' });
    fake.seed('Mailbox', '', { name: 'broken' });
    const admin = client(fake);
    expect(await admin.shareFolders('g1', 'a7', 'read')).toBe(2);
    const body = fake.requests.at(-2)!.body as {
      using: string[];
      methodCalls: [string, Record<string, unknown>, string][];
    };
    expect(body.using).toContain('urn:ietf:params:jmap:mail:share');
    expect(body.methodCalls[0]).toEqual([
      'Mailbox/set',
      {
        accountId: 'g1',
        update: {
          m1: { 'shareWith/a7': SHARE_RIGHTS.read },
          m2: { 'shareWith/a7': SHARE_RIGHTS.read },
        },
      },
      'c0',
    ]);
    expect(fake.store['Mailbox']!['m1']!['shareWith/a7']).toEqual({
      mayReadItems: true,
      maySetSeen: true,
      maySetKeywords: true,
    });
    expect(fake.store['x:Account']!['a7']).toEqual({ 'memberGroupIds/g1': null });
    await admin.shareFolders('g1', 'a7', 'read-send');
    expect(fake.store['Mailbox']!['m2']!['shareWith/a7']).toMatchObject({
      maySubmit: true,
      mayAddItems: true,
    });
    expect(fake.store['x:Account']!['a7']).toEqual({ 'memberGroupIds/g1': true });
    await admin.shareFolders('g1', 'a7', null);
    expect(fake.store['Mailbox']!['m1']!['shareWith/a7']).toBeNull();
    expect(fake.store['x:Account']!['a7']).toEqual({ 'memberGroupIds/g1': null });
  });

  it('refuses to grant on an account without folders and reports refused folders', async () => {
    const empty = new FakeStalwart();
    await expect(client(empty).shareFolders('g1', 'a7', 'read')).rejects.toMatchObject({
      type: 'noFolders',
      status: 409,
    });
    expect(await client(empty).shareFolders('g1', 'a7', null)).toBe(0);
    const malformed = new FakeStalwart();
    malformed.fetch = (input) =>
      Promise.resolve(
        new Response(
          String(input).endsWith('/jmap/session')
            ? JSON.stringify({ apiUrl: '/jmap' })
            : JSON.stringify({ methodResponses: [['Mailbox/get', { list: 'x' }, 'c0']] }),
          { status: 200 },
        ),
      );
    expect(await client(malformed).shareFolders('g1', 'a7', null)).toBe(0);
    const refusing = new FakeStalwart();
    refusing.seed('Mailbox', 'm1', { name: 'Inbox' });
    refusing.rejectUpdate = { type: 'forbidden', description: 'no' };
    await expect(client(refusing).shareFolders('g1', 'a7', 'read')).rejects.toMatchObject({ status: 422 });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
