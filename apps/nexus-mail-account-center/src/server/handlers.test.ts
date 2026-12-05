// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/server/handlers.test.ts
// Responsibility:   Implements handlers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { COOKIES } from './cookies';
import { afterEach, describe, expect, it } from 'vitest';
import * as handlers from './handlers';
import { aliases, domainRoute, groupRoute, mailboxes, me } from './handlers';
import type { Counters } from './rate-limit';
import { runtime, useRuntime } from './runtime';

const PUBLIC = 'https://konto.example.com';

class MemoryKv implements KeyValue {
  readonly data = new Map<string, string>();
  get(key: string) {
    return Promise.resolve(this.data.get(key) ?? null);
  }
  set(key: string, value: string) {
    this.data.set(key, value);
    return Promise.resolve('OK');
  }
  del(key: string) {
    this.data.delete(key);
    return Promise.resolve(1);
  }
}

async function install(respond: (url: string, init?: RequestInit) => Response) {
  const key = Buffer.alloc(32, 3);
  const sessions = new SessionStore(new MemoryKv(), key, 3600);
  const oidc = new OidcClient('https://home.example.com', 'nexus-mail-account-center');
  const sessionId = await sessions.create({
    subject: 'u-1',
    email: 'ewa@example.org',
    name: 'Ewa',
    idToken: 'id',
    refreshToken: null,
    access: { home: { token: 't', expiresAt: Date.now() + 600_000 } },
    createdAt: Date.now(),
  });
  useRuntime({
    auth: { oidc, sessions, key, publicUrl: PUBLIC, cookies: COOKIES },
    mailboxes: {
      sessions,
      oidc,
      controlPlaneUrl: 'http://cp',
      fetch: ((url: RequestInfo | URL, init?: RequestInit) =>
        Promise.resolve(respond(String(url), init))) as typeof fetch,
    },
    publicOrigin: PUBLIC,
    webmailUrl: 'https://mail.example.com',
    homeAccountUrl: 'https://home.example.com/account',
    homeSecurityUrl: 'https://home.example.com/account#bezpieczenstwo',
    homeRegistrationUrl: 'https://home.example.com/create-account',
    domains: ['example.com'],
    counters,
  });
  return { cookie: `${COOKIES.session}=${sessionId}`, counters };
}

class MemoryCounters implements Counters {
  readonly values = new Map<string, number>();
  readonly expiries = new Map<string, number>();
  incr(key: string) {
    const next = (this.values.get(key) ?? 0) + 1;
    this.values.set(key, next);
    return Promise.resolve(next);
  }
  expire(key: string, seconds: number) {
    this.expiries.set(key, seconds);
    return Promise.resolve(1);
  }
}

let counters = new MemoryCounters();

afterEach(() => {
  useRuntime(null);
  counters = new MemoryCounters();
});

describe('runtime', () => {
  it('builds the collaborators from the environment once', () => {
    useRuntime(null);
    const environment = process.env;
    process.env = {
      ...environment,
      PUBLIC_URL: PUBLIC,
      HOME_ISSUER: 'https://home.example.com',
      HOME_ACCOUNT_URL: 'https://home.example.com/account',
      CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
      WEBMAIL_URL: 'https://mail.example.com',
      MAIL_DOMAINS: 'example.com',
      VALKEY_URL: 'redis://127.0.0.1:1',
      SESSION_KEY: Buffer.alloc(32, 1).toString('base64'),
    };
    try {
      const first = runtime();
      expect(runtime()).toBe(first);
      expect(first).toMatchObject({ publicOrigin: PUBLIC, domains: ['example.com'] });
      expect(first.homeAccountUrl).toBe('https://home.example.com/account');
      expect(first.homeSecurityUrl).toBe('https://home.example.com/account#bezpieczenstwo');
      expect(first.homeRegistrationUrl).toBe('https://home.example.com/create-account');
      (first.auth.sessions as unknown as { kv: { disconnect: () => void } }).kv.disconnect();
    } finally {
      process.env = environment;
    }
  });
});

describe('Account Center routes', () => {
  it('returns the overview with the registration of Nexus Home, and the signed-in identity', async () => {
    const { cookie } = await install(() => Response.json([]));
    const overview = await mailboxes(new Request(`${PUBLIC}/api/mailboxes`, { headers: { cookie } }));
    expect(await overview.json()).toEqual({
      mailboxes: [],
      domains: ['example.com'],
      webmailUrl: 'https://mail.example.com',
      homeAccountUrl: 'https://home.example.com/account',
      homeSecurityUrl: 'https://home.example.com/account#bezpieczenstwo',
      homeRegistrationUrl: 'https://home.example.com/create-account',
    });
    expect(await (await me(new Request(`${PUBLIC}/api/me`, { headers: { cookie } }))).json()).toMatchObject({
      subject: 'u-1',
    });
  });

  it('does not create mailboxes or check addresses: the account of Nexus Home is the mailbox', () => {
    expect('create' in handlers).toBe(false);
    expect('availability' in handlers).toBe(false);
  });

  it('requires a session for the overview and answers a refusal of the control plane as problem details', async () => {
    expect((await mailboxes(new Request(`${PUBLIC}/api/mailboxes`))).status).toBe(401);
    const { cookie } = await install(() =>
      Response.json({ type: 'x/mail-server-unavailable', title: 'Down', status: 502 }, { status: 502 }),
    );
    const refused = await mailboxes(new Request(`${PUBLIC}/api/mailboxes`, { headers: { cookie } }));
    expect(refused.status).toBe(502);
    expect(refused.headers.get('content-type')).toBe('application/problem+json');
    expect(await refused.json()).toMatchObject({
      type: 'https://docs.danaco-nexus.pl/problems/mail-server-unavailable',
    });
  });

  it('passes domain actions to the control plane and offers verified own domains', async () => {
    const seen: string[] = [];
    const { cookie } = await install((url, init) => {
      seen.push(`${init?.method ?? 'GET'} ${url}`);
      if (init?.method === 'DELETE') return new Response(null, { status: 204 });
      if (url.endsWith('/v1/me/domains') && !init?.method)
        return Response.json([
          { name: 'firma.example', verified: true },
          { name: 'nowa.example', verified: false },
        ]);
      return Response.json(url.endsWith('/v1/me/mailboxes') ? [] : { ok: true });
    });
    const call = (method: string, path = '', body?: unknown, name?: string, verify = false) =>
      domainRoute(
        new Request(`${PUBLIC}/api/domains${path}`, {
          method,
          headers: { cookie, origin: PUBLIC, 'x-requested-with': 'nexus' },
          ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
        }),
        name,
        verify,
      );
    await call('GET');
    await call('POST', '', { name: 'firma.example' });
    await call('GET', '/firma.example', undefined, 'firma.example');
    await call('POST', '/firma.example/verify', undefined, 'firma.example', true);
    expect(await (await call('DELETE', '/firma.example', undefined, 'firma.example')).json()).toEqual({
      deleted: 'firma.example',
    });
    expect(seen).toEqual([
      'GET http://cp/v1/me/domains',
      'POST http://cp/v1/me/domains',
      'GET http://cp/v1/me/domains/firma.example/dns',
      'POST http://cp/v1/me/domains/firma.example/verify',
      'DELETE http://cp/v1/me/domains/firma.example',
    ]);
    expect((await call('POST', '', '{')).status).toBe(400);
    const overview = await mailboxes(new Request(`${PUBLIC}/api/mailboxes`, { headers: { cookie } }));
    expect(await overview.json()).toMatchObject({ domains: ['example.com', 'firma.example'] });
    const forged = await domainRoute(
      new Request(`${PUBLIC}/api/domains`, { method: 'POST', headers: { cookie, origin: 'https://evil' } }),
    );
    expect(forged.status).toBe(403);
  });

  it('passes group actions to the control plane', async () => {
    const seen: string[] = [];
    const { cookie } = await install((url, init) => {
      seen.push(`${init?.method ?? 'GET'} ${url} ${typeof init?.body === 'string' ? init.body : ''}`.trim());
      if (init?.method === 'DELETE') return new Response(null, { status: 204 });
      return Response.json(init?.method ? { id: 'g' } : []);
    });
    const call = (method: string, id?: string, body?: unknown, headers: Record<string, string> = {}) =>
      groupRoute(
        new Request(`${PUBLIC}/api/groups${id ? `/${id}` : ''}`, {
          method,
          headers: { cookie, origin: PUBLIC, 'x-requested-with': 'nexus', ...headers },
          ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
        }),
        id,
      );
    expect(await (await call('GET')).json()).toEqual([]);
    await call('POST', undefined, { localPart: 'rodzina', domain: 'example.com', recipients: ['a@x.pl'] });
    await call('PUT', 'g 1', { recipients: ['b@x.pl'] });
    expect(await (await call('DELETE', 'g')).json()).toEqual({ deleted: 'g' });
    expect(seen).toEqual([
      'GET http://cp/v1/me/lists',
      'POST http://cp/v1/me/lists {"localPart":"rodzina","domain":"example.com","recipients":["a@x.pl"]}',
      'PUT http://cp/v1/me/lists/g%201/recipients {"recipients":["b@x.pl"]}',
      'DELETE http://cp/v1/me/lists/g',
    ]);
    expect((await call('POST', undefined, '{')).status).toBe(400);
    expect((await call('PUT', 'g', { recipients: 'x' })).status).toBe(400);
    expect((await call('GET', undefined, undefined, { origin: 'https://evil' })).status).toBe(200);
    expect((await call('POST', undefined, {}, { origin: 'https://evil' })).status).toBe(403);
  });

  it('replaces aliases of a mailbox through the control plane', async () => {
    const seen: string[] = [];
    const { cookie } = await install((url, init) => {
      seen.push(`${init?.method ?? 'GET'} ${url}`);
      return Response.json({ id: 'm', address: 'a@example.com', aliases: ['b@example.com'] });
    });
    const request = (body: unknown, headers: Record<string, string> = {}) =>
      new Request(`${PUBLIC}/api/mailboxes/m/aliases`, {
        method: 'PUT',
        headers: { cookie, origin: PUBLIC, 'x-requested-with': 'nexus', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });
    const done = await aliases(request({ aliases: ['b@example.com'] }), 'm');
    expect(await done.json()).toMatchObject({ aliases: ['b@example.com'] });
    expect(seen).toEqual(['PUT http://cp/v1/me/mailboxes/m/aliases']);
    expect((await aliases(request('{'), 'm')).status).toBe(400);
    expect((await aliases(request({ aliases: ['x'] }, { origin: 'https://evil' }), 'm')).status).toBe(403);
  });

  it('passes unexpected failures on', async () => {
    const broken = await install(() => {
      throw new Error('network down');
    });
    await expect(
      mailboxes(new Request(`${PUBLIC}/api/mailboxes`, { headers: { cookie: broken.cookie } })),
    ).rejects.toThrow('network down');
  });
});

describe('attempt limits of domain checks', () => {
  it('counts verifying and adding domains per session and refuses beyond the limit', async () => {
    const seen: string[] = [];
    const { cookie } = await install((url, init) => {
      seen.push(`${init?.method ?? 'GET'} ${url}`);
      return Response.json({ ready: true, checks: [] });
    });
    // The cookie of `install` is `name=value` without attributes.
    const sessionId = cookie.slice(cookie.indexOf('=') + 1).split(';')[0];
    const request = (method: string) =>
      new Request(`${PUBLIC}/api/domains/firma.example/verify`, {
        method,
        headers: { cookie, origin: PUBLIC, 'x-requested-with': 'nexus' },
      });
    expect((await domainRoute(request('POST'), 'firma.example', true)).status).toBe(200);
    expect(counters.values.get(`nexus-account-center:limit:domain:session:${sessionId}`)).toBe(1);
    counters.values.set(`nexus-account-center:limit:domain:session:${sessionId}`, 30);
    const limited = await domainRoute(request('POST'), 'firma.example', true);
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('3600');
    const add = await domainRoute(
      new Request(`${PUBLIC}/api/domains`, {
        method: 'POST',
        headers: { cookie, origin: PUBLIC, 'x-requested-with': 'nexus', 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'nowa.example' }),
      }),
    );
    expect(add.status).toBe(429);
    expect(seen).toHaveLength(1);
    // Reading the list and the records is not a probe and is not counted.
    const list = await domainRoute(
      new Request(`${PUBLIC}/api/domains`, { headers: { cookie, 'x-requested-with': 'nexus' } }),
    );
    expect(list.status).toBe(200);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
