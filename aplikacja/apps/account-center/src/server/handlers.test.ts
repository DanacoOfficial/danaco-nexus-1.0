import { type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { COOKIES } from './cookies';
import { DEVICE_COOKIE, newDeviceCookieValue } from './device';
import { afterEach, describe, expect, it } from 'vitest';
import { aliases, availability, create, domainRoute, groupRoute, mailboxes, me } from './handlers';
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

const DEVICE_KEY = Buffer.alloc(32, 5);

async function install(
  respond: (url: string, init?: RequestInit) => Response,
  options: { device?: string } = {},
) {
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
    homeAccountUrl: 'https://home.example.com/konto',
    homeSecurityUrl: 'https://home.example.com/konto#bezpieczenstwo',
    deviceKey: DEVICE_KEY,
    domains: ['example.com'],
    counters,
  });
  const session = `${COOKIES.session}=${sessionId}`;
  return {
    cookie: `${session}; ${DEVICE_COOKIE}=${options.device ?? newDeviceCookieValue(DEVICE_KEY)}`,
    sessionOnly: session,
    counters,
  };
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

describe('mailbox creation limits', () => {
  it('counts attempts per address and per session and refuses beyond the daily limit', async () => {
    const { cookie } = await install((_url, init) =>
      init?.method === 'POST'
        ? Response.json({ type: 'x/address-unavailable', title: 'Taken', status: 409 }, { status: 409 })
        : Response.json([]),
    );
    const attempt = () =>
      create(
        post({ localPart: 'a', domain: 'example.com' }, cookie, {
          'x-forwarded-for': '203.0.113.9, 10.0.0.1',
        }),
      );
    for (let index = 0; index < 3; index += 1) expect((await attempt()).status).toBe(409);
    const limited = await attempt();
    expect(limited.status).toBe(429);
    expect(counters.values.get('nexus-account-center:limit:create:ip:10.0.0.1')).toBe(4);
    expect(counters.expiries.get('nexus-account-center:limit:create:ip:10.0.0.1')).toBe(86_400);
    // Without a proxy header or a session the requests still count, under shared keys.
    expect((await create(post({ localPart: 'a', domain: 'example.com' }, ''))).status).toBe(401);
    expect(counters.values.get('nexus-account-center:limit:create:ip:unknown')).toBe(1);
    expect(counters.values.get('nexus-account-center:limit:create:session:anonymous')).toBe(1);
  });

  it('counts a browser across sign-ins by its device cookie', async () => {
    const device = newDeviceCookieValue(DEVICE_KEY);
    const refuse = (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? Response.json({ type: 'x/address-unavailable', title: 'Taken', status: 409 }, { status: 409 })
        : Response.json([]);
    const attempt = (cookie: string) =>
      create(post({ localPart: 'a', domain: 'example.com' }, cookie, { 'x-forwarded-for': '203.0.113.1' }));
    const first = await install(refuse, { device });
    for (let index = 0; index < 3; index += 1) expect((await attempt(first.cookie)).status).toBe(409);
    const second = await install(refuse, { device });
    expect((await attempt(second.cookie)).status).toBe(429);
    const sessionId = second.sessionOnly.slice(second.sessionOnly.indexOf('=') + 1);
    expect(counters.values.get(`nexus-account-center:limit:create:session:${sessionId}`)).toBe(1);
    expect(counters.expiries.get(`nexus-account-center:limit:create:device:${device.split('.')[0]}`)).toBe(
      86_400,
    );
  });

  it('counts a browser without a genuine device cookie by its address, more strictly', async () => {
    const refuse = (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? Response.json({ type: 'x/address-unavailable', title: 'Taken', status: 409 }, { status: 409 })
        : Response.json([]);
    const { sessionOnly } = await install(refuse);
    const forged = `${sessionOnly}; ${DEVICE_COOKIE}=${'0'.repeat(32)}.forged`;
    const attempt = (cookie: string) =>
      create(post({ localPart: 'a', domain: 'example.com' }, cookie, { 'x-forwarded-for': '203.0.113.2' }));
    expect((await attempt(sessionOnly)).status).toBe(409);
    expect((await attempt(forged)).status).toBe(409);
    expect((await attempt(sessionOnly)).status).toBe(429);
    expect(counters.values.get('nexus-account-center:limit:create:unrecognized-device:203.0.113.2')).toBe(3);
  });

  it('stops at the address limit before counting the session', async () => {
    const { cookie } = await install(() => Response.json([]));
    counters.values.set('nexus-account-center:limit:create:ip:unknown', 10);
    expect((await create(post({ localPart: 'a', domain: 'example.com' }, cookie))).status).toBe(429);
    expect(counters.values.size).toBe(1);
  });
});

const post = (body: unknown, cookie: string, headers: Record<string, string> = {}) =>
  new Request(`${PUBLIC}/api/mailboxes`, {
    method: 'POST',
    headers: {
      cookie,
      origin: PUBLIC,
      'x-requested-with': 'nexus',
      'content-type': 'application/json',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('runtime', () => {
  it('builds the collaborators from the environment once', () => {
    useRuntime(null);
    const environment = process.env;
    process.env = {
      ...environment,
      PUBLIC_URL: PUBLIC,
      HOME_ISSUER: 'https://home.example.com',
      HOME_ACCOUNT_URL: 'https://home.example.com/konto',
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
      expect(first.homeAccountUrl).toBe('https://home.example.com/konto');
      expect(first.homeSecurityUrl).toBe('https://home.example.com/konto#bezpieczenstwo');
      (first.auth.sessions as unknown as { kv: { disconnect: () => void } }).kv.disconnect();
    } finally {
      process.env = environment;
    }
  });
});

describe('Account Center routes', () => {
  it('returns the overview, availability and the signed-in identity', async () => {
    const { cookie } = await install((url) =>
      url.includes('availability')
        ? Response.json({ address: 'a@example.com', available: true, reason: null })
        : Response.json([]),
    );
    const overview = await mailboxes(new Request(`${PUBLIC}/api/mailboxes`, { headers: { cookie } }));
    expect(await overview.json()).toEqual({
      mailboxes: [],
      domains: ['example.com'],
      webmailUrl: 'https://mail.example.com',
      homeAccountUrl: 'https://home.example.com/konto',
      homeSecurityUrl: 'https://home.example.com/konto#bezpieczenstwo',
      captchaSiteKey: null,
    });
    const check = await availability(
      new Request(`${PUBLIC}/api/availability?localPart=a&domain=example.com`, { headers: { cookie } }),
    );
    expect(await check.json()).toMatchObject({ available: true });
    expect(
      (await availability(new Request(`${PUBLIC}/api/availability`, { headers: { cookie } }))).status,
    ).toBe(200);
    expect(await (await me(new Request(`${PUBLIC}/api/me`, { headers: { cookie } }))).json()).toMatchObject({
      subject: 'u-1',
    });
  });

  it('creates mailboxes and answers problems as problem details', async () => {
    const { cookie } = await install((_url, init) => {
      if (init?.method === 'POST')
        return Response.json(
          { type: 'x/address-unavailable', title: 'Address not available', status: 409 },
          { status: 409 },
        );
      if (init?.method === 'PUT') return new Response(null, { status: 204 });
      return Response.json([]);
    });
    const refused = await create(post({ localPart: 'a', domain: 'example.com' }, cookie));
    expect(refused.status).toBe(409);
    expect(refused.headers.get('content-type')).toBe('application/problem+json');
    expect(await refused.json()).toMatchObject({
      type: 'https://docs.danaco-nexus.pl/problems/address-unavailable',
    });
    expect((await create(post('{', cookie))).status).toBe(400);
    expect((await create(post({ localPart: '' }, cookie))).status).toBe(400);
    expect(
      (await create(post({ localPart: 'a', domain: 'example.com' }, cookie, { origin: 'https://evil' })))
        .status,
    ).toBe(403);
    expect((await mailboxes(new Request(`${PUBLIC}/api/mailboxes`))).status).toBe(401);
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

  it('creates the mailbox and passes unexpected failures on', async () => {
    const mailbox = { id: 'm', address: 'a@example.com', domain: 'example.com', usedBytes: 0, quotaBytes: 1 };
    const { cookie } = await install((_url, init) =>
      init?.method === 'POST'
        ? Response.json(mailbox, { status: 201 })
        : init?.method === 'PUT'
          ? new Response(null, { status: 204 })
          : Response.json([]),
    );
    const created = await create(post({ localPart: 'a', domain: 'example.com' }, cookie));
    expect(await created.json()).toEqual(mailbox);
    const broken = await install(() => {
      throw new Error('network down');
    });
    await expect(
      mailboxes(new Request(`${PUBLIC}/api/mailboxes`, { headers: { cookie: broken.cookie } })),
    ).rejects.toThrow('network down');
  });
});

describe('attempt limits of the checks', () => {
  const check = (cookie: string, headers: Record<string, string> = {}, extra = '') =>
    availability(
      new Request(`${PUBLIC}/api/availability?localPart=a&domain=example.com${extra}`, {
        headers: { cookie, ...headers },
      }),
    );
  const seenAvailability = () => {
    const urls: string[] = [];
    return {
      urls,
      respond: (url: string) => {
        urls.push(url);
        return Response.json({ address: 'a@example.com', available: true, reason: null, reasonCode: null });
      },
    };
  };

  it('answers 429 with Retry-After once the session has used its checks, and does not ask the control plane', async () => {
    const seen = seenAvailability();
    const { cookie } = await install(seen.respond);
    const sessionId = cookie.slice(cookie.indexOf('=') + 1, cookie.indexOf(';'));
    counters.values.set(`nexus-account-center:limit:availability:session:${sessionId}`, 120);
    const limited = await check(cookie, { 'x-forwarded-for': '203.0.113.5' });
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('600');
    expect(limited.headers.get('content-type')).toBe('application/problem+json');
    expect(await limited.json()).toMatchObject({
      type: 'https://docs.danaco-nexus.pl/problems/too-many-attempts',
      retryAfterSeconds: 600,
    });
    expect(seen.urls).toEqual([]);
  });

  it('counts per address too and tells the time left when the store knows it', async () => {
    const seen = seenAvailability();
    const { cookie } = await install(seen.respond);
    Object.assign(counters, { ttl: () => Promise.resolve(42) });
    counters.values.set('nexus-account-center:limit:availability:ip:198.51.100.7', 600);
    const limited = await check(cookie, { 'x-forwarded-for': '198.51.100.7' });
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('42');
    // Another address is not affected by the first one's limit.
    expect((await check(cookie, { 'x-forwarded-for': '198.51.100.8' })).status).toBe(200);
  });

  it('lets a normal run of checks through and counts each of them', async () => {
    const seen = seenAvailability();
    const { cookie } = await install(seen.respond);
    for (let index = 0; index < 5; index += 1) expect((await check(cookie)).status).toBe(200);
    expect(seen.urls).toHaveLength(5);
    expect(counters.values.get('nexus-account-center:limit:availability:ip:unknown')).toBe(5);
    expect(counters.expiries.get('nexus-account-center:limit:availability:ip:unknown')).toBe(600);
  });

  it('counts verifying and adding domains per session and refuses beyond the limit', async () => {
    const seen: string[] = [];
    const { cookie } = await install((url, init) => {
      seen.push(`${init?.method ?? 'GET'} ${url}`);
      return Response.json({ ready: true, checks: [] });
    });
    const sessionId = cookie.slice(cookie.indexOf('=') + 1, cookie.indexOf(';'));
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

describe('captcha', () => {
  it('takes the site key from the platform and leaves it out while the captcha is off or unknown', async () => {
    const answer = (settings: unknown, status = 200) => (url: string) =>
      url.endsWith('/v1/me/captcha') ? Response.json(settings, { status }) : Response.json([]);
    const keyFor = async (respond: (url: string) => Response) => {
      useRuntime(null);
      const { cookie } = await install(respond);
      const overview = await mailboxes(new Request(`${PUBLIC}/api/mailboxes`, { headers: { cookie } }));
      return ((await overview.json()) as { captchaSiteKey: string | null }).captchaSiteKey;
    };
    expect(await keyFor(answer({ required: true, provider: 'turnstile', siteKey: '0x4AAAA-site' }))).toBe(
      '0x4AAAA-site',
    );
    expect(await keyFor(answer({ required: false, provider: null, siteKey: null }))).toBeNull();
    expect(await keyFor(answer({ title: 'unknown' }, 404))).toBeNull();
  });

  it('passes the token of a mailbox request on to the control plane and sends none with a check', async () => {
    const bodies: string[] = [];
    const urls: string[] = [];
    const { cookie } = await install((url, init) => {
      if (init?.method === 'POST') {
        bodies.push(String(init.body));
        return Response.json({ id: 'm', address: 'a@example.com', usedBytes: 0, quotaBytes: 1 }, { status: 201 });
      }
      urls.push(url);
      return Response.json({ address: 'a@example.com', available: true, reason: null });
    });
    await create(post({ localPart: 'a', domain: 'example.com', captchaToken: 'token-1' }, cookie));
    expect(JSON.parse(bodies[0] ?? '{}')).toMatchObject({ captchaToken: 'token-1' });
    await create(post({ localPart: 'b', domain: 'example.com' }, cookie));
    expect(JSON.parse(bodies[1] ?? '{}')).not.toHaveProperty('captchaToken');
    // A token sent with a check is not passed on: the platform does not verify it there and the token is single-use.
    await availability(
      new Request(`${PUBLIC}/api/availability?localPart=a&domain=example.com&captchaToken=token-2`, {
        headers: { cookie },
      }),
    );
    expect(urls.at(-1)).not.toContain('captchaToken');
    await availability(
      new Request(`${PUBLIC}/api/availability?localPart=a&domain=example.com`, { headers: { cookie } }),
    );
    expect(urls.at(-1)).not.toContain('captchaToken');
  });

  it('refuses an empty or oversized token as a malformed request', async () => {
    const { cookie } = await install(() => Response.json({}));
    expect((await create(post({ localPart: 'a', domain: 'example.com', captchaToken: '' }, cookie))).status).toBe(400);
    expect(
      (await create(post({ localPart: 'a', domain: 'example.com', captchaToken: 'x'.repeat(5000) }, cookie)))
        .status,
    ).toBe(400);
  });

  it('opens script, connection and frame of the widget in the page policy and nothing else', async () => {
    const { withTurnstilePolicy } = await import('./captcha');
    const policy = "default-src 'self'; script-src 'nonce-x' 'strict-dynamic'; connect-src 'self'; frame-src 'self'; object-src 'none'";
    const widened = withTurnstilePolicy(policy);
    expect(widened).toBe(
      "default-src 'self'; script-src 'nonce-x' 'strict-dynamic' https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com; object-src 'none'",
    );
    expect(withTurnstilePolicy(widened)).toBe(widened);
  });
});
