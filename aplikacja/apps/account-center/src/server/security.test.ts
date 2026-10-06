import { type KeyValue, OidcClient, SESSION_COOKIE, SessionStore } from '@nexus-mail/bff';
import { afterEach, describe, expect, it } from 'vitest';
import { securityRoute } from './handlers';
import type { Counters } from './rate-limit';
import { useRuntime } from './runtime';
import { security } from './security';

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

const counters: Counters = { incr: () => Promise.resolve(1), expire: () => Promise.resolve(1) };

async function install(respond: (url: string, init?: RequestInit) => Response, withAccountsToken = true) {
  const key = Buffer.alloc(32, 5);
  const sessions = new SessionStore(new MemoryKv(), key, 3600);
  const oidc = new OidcClient('https://accounts.example.com/oidc', 'nexus-account-center');
  const sessionId = await sessions.create({
    subject: 'u-1',
    email: 'ewa@example.org',
    name: 'Ewa',
    idToken: 'id',
    refreshToken: null,
    access: withAccountsToken
      ? { 'urn:nexus:accounts': { token: 'acc-token', expiresAt: Date.now() + 600_000 } }
      : {},
    createdAt: Date.now(),
  });
  const seen: string[] = [];
  const context = {
    sessions,
    oidc,
    controlPlaneUrl: 'http://cp',
    accountsUrl: 'http://acc/',
    serviceToken: () => Promise.resolve('svc'),
    fetch: ((url: RequestInfo | URL, init?: RequestInit) => {
      seen.push(`${init?.method ?? 'GET'} ${String(url)} ${String(init?.body ?? '')}`.trim());
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer acc-token');
      return Promise.resolve(respond(String(url), init));
    }) as typeof fetch,
  };
  useRuntime({
    auth: { oidc, sessions, key, publicUrl: PUBLIC, resources: ['urn:nexus:accounts'] },
    mailboxes: context,
    publicOrigin: PUBLIC,
    webmailUrl: 'https://mail.example.com',
    domains: ['example.com'],
    counters,
  });
  return { cookie: `${SESSION_COOKIE}=${sessionId}`, seen, context, sessionId };
}

const request = (path: string, cookie: string, init: RequestInit = {}, origin = PUBLIC) =>
  new Request(`${PUBLIC}${path}`, {
    ...init,
    headers: { cookie, origin, 'x-requested-with': 'nexus', 'content-type': 'application/json' },
  });

afterEach(() => {
  useRuntime(null);
});

describe('security settings', () => {
  it('reads the second-factor state and the devices with the person’s account token', async () => {
    const { cookie, seen } = await install((url) =>
      url.endsWith('/devices')
        ? Response.json([{ id: 'd1', current: true }])
        : Response.json({ totp: false, passkeys: 0, backupCodesRemaining: 0, required: false }),
    );
    expect(await (await securityRoute(request('/api/security', cookie))).json()).toMatchObject({
      totp: false,
    });
    expect(await (await securityRoute(request('/api/security/devices', cookie), '')).json()).toEqual([
      { id: 'd1', current: true },
    ]);
    expect(seen).toEqual(['GET http://acc/v1/me/mfa', 'GET http://acc/v1/me/devices']);
  });

  it('enrols, confirms and turns off the authenticator, renews backup codes and signs out a device', async () => {
    const { cookie, seen } = await install((url, init) => {
      if (init?.method === 'DELETE') return new Response(null, { status: 204 });
      if (url.endsWith('/mfa/totp')) return Response.json({ secret: 'ABC', otpauthUri: 'otpauth://totp/x' });
      if (url.endsWith('/confirm') || url.endsWith('/backup-codes'))
        return Response.json({ backupCodes: ['1'] });
      return new Response(null, { status: 204 });
    });
    const post = (step: string, body?: unknown) =>
      securityRoute(
        request(`/api/security?step=${step}`, cookie, {
          method: 'POST',
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
      );
    expect(await (await post('begin-totp')).json()).toEqual({
      secret: 'ABC',
      otpauthUri: 'otpauth://totp/x',
    });
    expect(await (await post('confirm-totp', { code: '123456' })).json()).toEqual({ backupCodes: ['1'] });
    expect(await (await post('backup-codes')).json()).toEqual({ backupCodes: ['1'] });
    expect(await (await post('disable-totp', { code: 'abcd-efgh' })).json()).toEqual({ ok: true });
    const revoked = await securityRoute(
      request('/api/security/devices/d%202', cookie, { method: 'DELETE' }),
      'd 2',
    );
    expect(await revoked.json()).toEqual({ ok: true });
    expect(seen).toEqual([
      'POST http://acc/v1/me/mfa/totp',
      'POST http://acc/v1/me/mfa/totp/confirm {"code":"123456"}',
      'POST http://acc/v1/me/mfa/backup-codes',
      'POST http://acc/v1/me/mfa/totp/disable {"code":"abcd-efgh"}',
      'DELETE http://acc/v1/me/devices/d%202',
    ]);
  });

  it('refuses cross-site calls, bad input and unknown steps', async () => {
    const { cookie, seen } = await install(() => Response.json({}));
    const foreign = request(
      '/api/security?step=begin-totp',
      cookie,
      { method: 'POST' },
      'https://evil.example',
    );
    expect((await securityRoute(foreign)).status).toBe(403);
    const confirm = request('/api/security?step=confirm-totp', cookie, { method: 'POST', body: '{' });
    expect((await securityRoute(confirm)).status).toBe(400);
    const short = request('/api/security?step=disable-totp', cookie, {
      method: 'POST',
      body: '{"code":"1"}',
    });
    expect((await securityRoute(short)).status).toBe(400);
    const unknown = await securityRoute(request('/api/security?step=other', cookie, { method: 'POST' }));
    expect(await unknown.json()).toMatchObject({ status: 400, title: 'Unknown step' });
    expect(seen).toEqual([]);
  });

  it('passes the problem of Nexus Accounts on with its code and title only', async () => {
    const { cookie } = await install(() =>
      Response.json(
        {
          type: 'https://docs.danaco-nexus.pl/problems/invalid_second_factor',
          title: 'The verification code is incorrect.',
          status: 401,
          detail: 'internal',
        },
        { status: 401 },
      ),
    );
    const refused = await securityRoute(
      request('/api/security?step=confirm-totp', cookie, { method: 'POST', body: '{"code":"000000"}' }),
    );
    expect(refused.status).toBe(401);
    expect(await refused.json()).toEqual({
      type: 'https://docs.danaco-nexus.pl/problems/invalid_second_factor',
      title: 'The verification code is incorrect.',
      status: 401,
    });
    const { context, sessionId } = await install(() => new Response('not json', { status: 500 }));
    await expect(security(context, sessionId, { kind: 'state' })).rejects.toMatchObject({
      status: 500,
      code: 'error',
      message: 'Request failed',
    });
  });

  it('asks to sign in without a session or a usable account token', async () => {
    const { context } = await install(() => Response.json({}), false);
    await expect(security(context, undefined, { kind: 'state' })).rejects.toMatchObject({ status: 401 });
    const { context: expired, sessionId } = await install(() => Response.json({}), false);
    await expect(security(expired, sessionId, { kind: 'devices' })).rejects.toMatchObject({
      status: 401,
      code: 'sign-in-required',
    });
  });
});
