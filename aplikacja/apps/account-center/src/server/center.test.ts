import { type KeyValue, OidcClient, SessionStore } from '@nexus-mail/bff';
import { describe, expect, it, vi } from 'vitest';
import { centerConfig, CenterConfigSchema } from './config';
import {
  CenterError,
  checkAvailability,
  createMailbox,
  listMailboxes,
  type MailboxContext,
} from './mailboxes';
import { serviceTokenSource } from './service-token';

const KEY = Buffer.alloc(32, 7);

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

interface Call {
  url: string;
  method: string;
  authorization: string | null;
  body: unknown;
}

async function setup(respond: (call: Call) => Response) {
  const sessions = new SessionStore(new MemoryKv(), KEY, 3600);
  const sessionId = await sessions.create({
    subject: 'u-ewa',
    email: 'ewa@example.org',
    name: 'Ewa',
    idToken: 'id',
    refreshToken: null,
    access: { 'urn:nexus:control-plane': { token: 'user-token', expiresAt: Date.now() + 600_000 } },
    createdAt: Date.now(),
  });
  const calls: Call[] = [];
  const context: MailboxContext = {
    sessions,
    oidc: new OidcClient('https://accounts.example.com/oidc', 'nexus-account-center'),
    controlPlaneUrl: 'http://127.0.0.1:13002/',
    accountsUrl: 'http://127.0.0.1:13001',
    serviceToken: () => Promise.resolve('service-token'),
    fetch: ((input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const call = {
        url: String(input),
        method: init?.method ?? 'GET',
        authorization: headers.get('authorization'),
        body: init?.body ? (JSON.parse(String(init.body)) as unknown) : null,
      };
      calls.push(call);
      return Promise.resolve(respond(call));
    }) as typeof fetch,
  };
  return { context, sessionId, calls, sessions };
}

const mailbox = { id: 'm1', address: 'ewa@example.com', domain: 'example.com', usedBytes: 0, quotaBytes: 10 };

describe('Account Center mailboxes', () => {
  it('lists mailboxes and checks availability with the person token', async () => {
    const { context, sessionId, calls } = await setup((call) =>
      call.url.includes('availability')
        ? Response.json({ address: 'ewa@example.com', available: true, reason: null })
        : Response.json([mailbox]),
    );
    expect(await listMailboxes(context, sessionId)).toEqual([mailbox]);
    expect(await checkAvailability(context, sessionId, 'Ewa', 'example.com')).toMatchObject({
      available: true,
    });
    expect(calls.map((call) => call.url)).toEqual([
      'http://127.0.0.1:13002/v1/me/mailboxes',
      'http://127.0.0.1:13002/v1/me/mailboxes/availability?localPart=Ewa&domain=example.com',
    ]);
    expect(calls.every((call) => call.authorization === 'Bearer user-token')).toBe(true);
  });

  it('makes the first mailbox the sign-in address and leaves it for later ones', async () => {
    let owned: unknown[] = [];
    const { context, sessionId, calls } = await setup((call) => {
      if (call.method === 'PUT') return new Response(null, { status: 204 });
      if (call.method === 'POST') return Response.json(mailbox, { status: 201 });
      return Response.json(owned);
    });
    expect(await createMailbox(context, sessionId, { localPart: 'ewa', domain: 'example.com' })).toEqual(
      mailbox,
    );
    expect(calls.at(-1)).toMatchObject({
      url: 'http://127.0.0.1:13001/v1/admin/users/u-ewa/mail-address',
      method: 'PUT',
      authorization: 'Bearer service-token',
      body: { address: 'ewa@example.com' },
    });
    owned = [mailbox];
    calls.length = 0;
    await createMailbox(context, sessionId, { localPart: 'ewa2', domain: 'example.com' });
    expect(calls.some((call) => call.method === 'PUT')).toBe(false);
  });

  it('turns problems of the control plane into errors and requires a session', async () => {
    const { context, sessionId, sessions } = await setup(() =>
      Response.json(
        {
          type: 'https://docs.danaco-nexus.pl/problems/mailbox-limit',
          title: 'Mailbox limit reached',
          status: 409,
          limit: 3,
        },
        { status: 409 },
      ),
    );
    const failure = await createMailbox(context, sessionId, { localPart: 'x', domain: 'example.com' }).catch(
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(CenterError);
    expect(failure).toMatchObject({ status: 409, code: 'mailbox-limit', details: { limit: 3 } });
    await expect(listMailboxes(context, undefined)).rejects.toMatchObject({ status: 401 });
    await sessions.destroy(sessionId);
    await expect(listMailboxes(context, sessionId)).rejects.toMatchObject({ status: 401 });
    await expect(createMailbox(context, 'nope', { localPart: 'x', domain: 'y.pl' })).rejects.toMatchObject({
      status: 401,
    });
  });

  it('reports responses without problem details and unexpected failures', async () => {
    const plain = await setup(() => new Response('oops', { status: 500 }));
    await expect(listMailboxes(plain.context, plain.sessionId)).rejects.toMatchObject({
      status: 500,
      code: 'error',
    });
    const titled = await setup(() => Response.json({ title: 'Bad' }, { status: 400 }));
    await expect(listMailboxes(titled.context, titled.sessionId)).rejects.toMatchObject({ message: 'Bad' });
    const broken = await setup(() => new Response(null, { status: 200 }));
    broken.context.sessions.accessToken = () => Promise.reject(new Error('valkey down'));
    await expect(listMailboxes(broken.context, broken.sessionId)).rejects.toThrow('valkey down');
  });
});

describe('service token', () => {
  it('fetches a client-credentials token and caches it until shortly before expiry', async () => {
    let now = 1_000_000;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      expect(new Headers(init?.headers).get('authorization')).toBe(
        `Basic ${Buffer.from('svc:secret').toString('base64')}`,
      );
      expect(String(init?.body)).toContain('grant_type=client_credentials');
      return Promise.resolve(
        Response.json({ access_token: `t${fetchMock.mock.calls.length}`, expires_in: 60 }),
      );
    });
    const source = serviceTokenSource({
      issuer: 'https://accounts.example.com/oidc/',
      clientId: 'svc',
      clientSecret: 'secret',
      fetch: fetchMock as typeof fetch,
      now: () => now,
    });
    expect(await source()).toBe('t1');
    expect(await source()).toBe('t1');
    now += 40_000;
    expect(await source()).toBe('t2');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://accounts.example.com/oidc/token');
  });

  it('rejects refused and malformed token responses and defaults the lifetime', async () => {
    const refused = serviceTokenSource({
      issuer: 'https://a/oidc',
      clientId: 'svc',
      clientSecret: 's',
      fetch: (() => Promise.resolve(new Response(null, { status: 401 }))) as typeof fetch,
    });
    await expect(refused()).rejects.toThrow('HTTP 401');
    const malformed = serviceTokenSource({
      issuer: 'https://a/oidc',
      clientId: 'svc',
      clientSecret: 's',
      fetch: (() => Promise.resolve(Response.json({}))) as typeof fetch,
    });
    await expect(malformed()).rejects.toThrow('no access token');
    const noLifetime = serviceTokenSource({
      issuer: 'https://a/oidc',
      clientId: 'svc',
      clientSecret: 's',
      fetch: (() => Promise.resolve(Response.json({ access_token: 'x' }))) as typeof fetch,
    });
    expect(await noLifetime()).toBe('x');
  });
});

describe('configuration', () => {
  const environment = {
    PUBLIC_URL: 'https://konto.example.com',
    ACCOUNTS_ISSUER: 'https://accounts.example.com/oidc',
    SERVICE_CLIENT_SECRET: 's'.repeat(32),
    ACCOUNTS_URL: 'https://accounts.example.com',
    CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
    WEBMAIL_URL: 'https://mail.example.com',
    MAIL_DOMAINS: 'Example.com, example.net,',
    VALKEY_URL: 'redis://127.0.0.1:16379',
    SESSION_KEY: KEY.toString('base64'),
  };

  it('validates the environment and lists the offered domains', () => {
    expect(CenterConfigSchema.parse(environment)).toMatchObject({
      MAIL_DOMAINS: ['example.com', 'example.net'],
      OIDC_CLIENT_ID: 'nexus-account-center',
    });
    expect(centerConfig(environment as unknown as NodeJS.ProcessEnv).PUBLIC_URL).toBe(
      'https://konto.example.com',
    );
    expect(centerConfig({} as NodeJS.ProcessEnv).PUBLIC_URL).toBe('https://konto.example.com');
    expect(CenterConfigSchema.safeParse({ ...environment, SESSION_KEY: 'short' }).success).toBe(false);
  });
});
