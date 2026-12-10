// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/server.test.ts
// Responsibility:   Implements server.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it, onTestFinished } from 'vitest';
import {
  completeLogin,
  controlPlaneMailTokens,
  cookieHeader,
  HOME_SCOPE,
  LOGIN_COOKIE,
  logout,
  type MailTokenExchange,
  NoMailboxError,
  readCookie,
  safeReturnPath,
  startLogin,
} from '@nexus-mail/bff';
import { webConfig, WebConfigSchema } from './config';
import { open, pkcePair, seal, sessionKey } from '@nexus-mail/bff';
import { OidcClient, OidcError } from '@nexus-mail/bff';
import { crossSiteRejected, withFileSecrets } from '@nexus-mail/bff';
import { proxyJmap } from './proxy';
import { type KeyValue, REFRESH_MARGIN_MS, SessionExpiredError, SessionStore } from '@nexus-mail/bff';

const ISSUER = 'https://home.example.com';
const PUBLIC = 'https://mail.example.com';
const KEY = randomBytes(32);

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

/** Identity provider double: discovery, token endpoint with rotating refresh tokens, ES256 ID tokens. */
async function provider(options: { endSession?: boolean } = {}) {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  const refreshTokens = new Set(['rt-0']);
  const calls: Record<string, string>[] = [];
  let counter = 0;
  let nonce = '';
  let failNextToken: string | null = null;
  const idToken = (claims: Record<string, unknown> = {}) =>
    new SignJWT({ email: 'jan@example.com', name: 'Jan', nonce, ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1' })
      .setIssuer(ISSUER)
      .setAudience('nexus-mail-web')
      .setSubject('user-1')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/.well-known/openid-configuration')) {
      return Response.json({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/auth`,
        token_endpoint: `${ISSUER}/token`,
        jwks_uri: `${ISSUER}/jwks`,
        ...(options.endSession === false ? {} : { end_session_endpoint: `${ISSUER}/session/end` }),
      });
    }
    const body = Object.fromEntries(new URLSearchParams(String(init?.body)));
    calls.push(body);
    if (failNextToken) {
      const error = failNextToken;
      failNextToken = null;
      return Response.json({ error }, { status: 400 });
    }
    if (body['grant_type'] === 'refresh_token') {
      if (!refreshTokens.delete(body['refresh_token'] ?? ''))
        return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    counter += 1;
    refreshTokens.add(`rt-${counter}`);
    return Response.json({
      access_token: `at-${counter}`,
      token_type: 'Bearer',
      expires_in: 300,
      refresh_token: `rt-${counter}`,
      ...(body['grant_type'] === 'authorization_code' ? { id_token: await idToken() } : {}),
    });
  }) as typeof fetch;
  const oidc = new OidcClient(ISSUER, 'nexus-mail-web', fetchImpl, () => createLocalJWKSet({ keys: [jwk] }));
  return {
    oidc,
    calls,
    idToken,
    setNonce: (value: string) => {
      nonce = value;
    },
    failNextToken: (error: string) => {
      failNextToken = error;
    },
  };
}

function context(oidc: OidcClient, now = { value: 1_000_000 }) {
  const kv = new MemoryKv();
  const sessions = new SessionStore(kv, KEY, 3600, () => now.value);
  return {
    kv,
    sessions,
    now,
    auth: {
      oidc,
      sessions,
      key: KEY,
      publicUrl: PUBLIC,
      now: () => now.value,
    },
  };
}

async function signIn(idp: Awaited<ReturnType<typeof provider>>, ctx: ReturnType<typeof context>) {
  const started = await startLogin(ctx.auth, '/inbox?view=unread');
  const authorize = new URL(started.location);
  idp.setNonce(authorize.searchParams.get('nonce') ?? '');
  const callback = new URL(`${PUBLIC}/auth/callback?code=c1&state=${authorize.searchParams.get('state')}`);
  return { started, authorize, result: await completeLogin(ctx.auth, callback, started.cookie.value) };
}

describe('configuration and crypto helpers', () => {
  it('validates the environment once', () => {
    const environment = {
      PUBLIC_URL: PUBLIC,
      HOME_ISSUER: ISSUER,
      CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
      ACCOUNT_CENTER_URL: `${PUBLIC}/mailboxes`,
      JMAP_URL: 'http://127.0.0.1:12080',
      VALKEY_URL: 'redis://127.0.0.1:16379',
      SESSION_KEY: KEY.toString('base64'),
    };
    expect(WebConfigSchema.parse(environment)).toMatchObject({
      OIDC_CLIENT_ID: 'nexus-mail-web',
      SESSION_TTL_DAYS: 14,
    });
    expect(webConfig(environment as unknown as NodeJS.ProcessEnv).PUBLIC_URL).toBe(PUBLIC);
    expect(webConfig({} as NodeJS.ProcessEnv).PUBLIC_URL).toBe(PUBLIC);
    expect(WebConfigSchema.safeParse({ ...environment, SESSION_KEY: 'short' }).success).toBe(false);
  });

  it('seals values bound to their record and builds PKCE pairs', () => {
    const sealed = seal(KEY, 'secret', 'a');
    expect(open(KEY, sealed, 'a')).toBe('secret');
    expect(() => open(KEY, sealed, 'b')).toThrow();
    expect(() => open(KEY, 'broken', 'a')).toThrow('Malformed');
    const [nonce, body, tag] = sealed.split('.');
    const truncated = Buffer.from(tag ?? '', 'base64url')
      .subarray(0, 4)
      .toString('base64url');
    expect(() => open(KEY, [nonce, body, truncated].join('.'), 'a')).toThrow();
    const { verifier, challenge } = pkcePair();
    expect(verifier).not.toBe(challenge);
    expect(sessionKey('x')).toMatch(/^nexus-web:session:/);
  });

  it('reads cookies and keeps return paths on this site', () => {
    expect(readCookie('a=1; __Host-nm_session=abc=; b=2', '__Host-nm_session')).toBe('abc=');
    expect(readCookie(null, 'x')).toBeUndefined();
    expect(cookieHeader({ name: 'n', value: 'v', maxAgeSeconds: 60 })).toBe(
      'n=v; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=60',
    );
    expect(safeReturnPath('/inbox')).toBe('/inbox');
    for (const unsafe of ['//evil.example', '/\\evil', 'https://evil.example', null])
      expect(safeReturnPath(unsafe)).toBe('/');
  });
});

describe('container secrets', () => {
  it('reads NAME from NAME_FILE unless NAME is set', () => {
    const read = (path: string) => (path === '/run/secrets/key' ? 'k\n' : 'other');
    expect(
      withFileSecrets(
        { SESSION_KEY_FILE: '/run/secrets/key', VALKEY_URL: 'set', VALKEY_URL_FILE: '/x', EMPTY_FILE: '' },
        read,
      ),
    ).toMatchObject({ SESSION_KEY: 'k', VALKEY_URL: 'set' });
    const directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    onTestFinished(() => {
      rmSync(directory, { recursive: true, force: true });
    });
    writeFileSync(join(directory, 'key'), 'from-file');
    expect(withFileSecrets({ SESSION_KEY_FILE: join(directory, 'key') })['SESSION_KEY']).toBe('from-file');
  });
});

describe('sign-in flow', () => {
  it('runs the authorization code flow with PKCE and opens an encrypted session', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { authorize, result, started } = await signIn(idp, ctx);
    expect(authorize.searchParams.get('code_challenge_method')).toBe('S256');
    expect(authorize.searchParams.getAll('resource')).toEqual([]);
    expect(authorize.searchParams.get('scope')).toBe(HOME_SCOPE);
    expect(authorize.searchParams.get('client_id')).toBe('nexus-mail-web');
    expect(authorize.searchParams.get('redirect_uri')).toBe(`${PUBLIC}/auth/callback`);
    expect(started.cookie.name).toBe(LOGIN_COOKIE);
    expect(result.returnTo).toBe('/inbox?view=unread');
    expect(idp.calls[0]).toMatchObject({ grant_type: 'authorization_code', client_id: 'nexus-mail-web' });
    expect(idp.calls[0]).not.toHaveProperty('resource');
    const session = await ctx.sessions.get(result.sessionId);
    expect(session).toMatchObject({ subject: 'user-1', email: 'jan@example.com', refreshToken: 'rt-1' });
    // Valkey holds ciphertext only.
    expect([...ctx.kv.data.values()][0]).not.toContain('rt-1');
  });

  it('rejects provider errors, expired or forged transactions and bad ID tokens', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const started = await startLogin(ctx.auth, null);
    const state = new URL(started.location).searchParams.get('state');
    const at = (query: string) => new URL(`${PUBLIC}/auth/callback?${query}`);
    await expect(
      completeLogin(ctx.auth, at('error=access_denied'), started.cookie.value),
    ).rejects.toMatchObject({ code: 'access_denied' });
    await expect(completeLogin(ctx.auth, at(`code=c&state=${state}`), undefined)).rejects.toMatchObject({
      code: 'login_expired',
    });
    await expect(completeLogin(ctx.auth, at(`code=c&state=${state}`), 'forged')).rejects.toMatchObject({
      code: 'login_expired',
    });
    await expect(
      completeLogin(ctx.auth, at('code=c&state=other'), started.cookie.value),
    ).rejects.toMatchObject({ code: 'state_mismatch' });
    await expect(completeLogin(ctx.auth, at(`state=${state}`), started.cookie.value)).rejects.toMatchObject({
      code: 'missing_code',
    });
    idp.setNonce('wrong');
    await expect(
      completeLogin(ctx.auth, at(`code=c&state=${state}`), started.cookie.value),
    ).rejects.toMatchObject({ code: 'invalid_id_token' });
    ctx.now.value += 11 * 60_000;
    await expect(
      completeLogin(ctx.auth, at(`code=c&state=${state}`), started.cookie.value),
    ).rejects.toMatchObject({ code: 'login_expired' });
  });

  it('refuses a token response without an ID token and a token endpoint error', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const noIdToken = new OidcClient(ISSUER, 'nexus-mail-web', (input: RequestInfo | URL) =>
      Promise.resolve(
        String(input).endsWith('openid-configuration')
          ? Response.json({
              issuer: ISSUER,
              authorization_endpoint: `${ISSUER}/auth`,
              token_endpoint: `${ISSUER}/token`,
              jwks_uri: `${ISSUER}/jwks`,
            })
          : Response.json({ access_token: 'a', token_type: 'Bearer', expires_in: 60 }),
      ),
    );
    const local = context(noIdToken);
    const started = await startLogin(local.auth, null);
    const state = new URL(started.location).searchParams.get('state');
    await expect(
      completeLogin(
        local.auth,
        new URL(`${PUBLIC}/auth/callback?code=c&state=${state}`),
        started.cookie.value,
      ),
    ).rejects.toMatchObject({ code: 'invalid_id_token' });
    idp.failNextToken('invalid_grant');
    const other = await startLogin(ctx.auth, null);
    const otherState = new URL(other.location).searchParams.get('state');
    await expect(
      completeLogin(
        ctx.auth,
        new URL(`${PUBLIC}/auth/callback?code=c&state=${otherState}`),
        other.cookie.value,
      ),
    ).rejects.toMatchObject({ code: 'invalid_grant' });
  });

  it('logs out locally and at the provider', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    const location = await logout(ctx.auth, result.sessionId);
    expect(location).toContain(`${ISSUER}/session/end?id_token_hint=`);
    expect(await ctx.sessions.get(result.sessionId)).toBeNull();
    expect(await logout(ctx.auth, undefined)).toBe(`${PUBLIC}/`);
    expect(await logout(ctx.auth, 'unknown')).toBe(`${PUBLIC}/`);
    const without = await provider({ endSession: false });
    const plain = context(without.oidc);
    const signed = await signIn(without, plain);
    expect(await logout(plain.auth, signed.result.sessionId)).toBe(`${PUBLIC}/`);
  });
});

describe('OIDC client', () => {
  it('retries discovery after a failure and checks the issuer', async () => {
    let calls = 0;
    const flaky = new OidcClient(ISSUER, 'c', () => {
      calls += 1;
      return Promise.resolve(
        calls === 1
          ? new Response(null, { status: 503 })
          : Response.json({
              issuer: 'https://other',
              authorization_endpoint: `${ISSUER}/a`,
              token_endpoint: `${ISSUER}/t`,
              jwks_uri: `${ISSUER}/j`,
            }),
      );
    });
    await expect(flaky.discover()).rejects.toMatchObject({ code: 'discovery_failed' });
    await expect(flaky.discover()).rejects.toMatchObject({ code: 'issuer_mismatch' });
    expect(new OidcError('x', 'y').name).toBe('OidcError');
  });

  it('uses a remote key set and the default fetch when none are injected', () => {
    expect(new OidcClient(ISSUER, 'c')).toBeInstanceOf(OidcClient);
  });

  it('reports an unparseable token error body', async () => {
    const odd = new OidcClient(ISSUER, 'c', (input: RequestInfo | URL) =>
      Promise.resolve(
        String(input).endsWith('openid-configuration')
          ? Response.json({
              issuer: ISSUER,
              authorization_endpoint: `${ISSUER}/a`,
              token_endpoint: `${ISSUER}/t`,
              jwks_uri: `${ISSUER}/j`,
            })
          : new Response('<html>', { status: 500 }),
      ),
    );
    await expect(odd.refresh('r')).rejects.toMatchObject({ code: 'token_error' });
  });
});

/** Control plane double: mail tokens naming `ewa@example.com`, counted per call. */
function mailTokens(
  now: { value: number },
  answer?: () => Promise<never>,
): MailTokenExchange & { homeTokens: string[] } {
  const homeTokens: string[] = [];
  const exchange = (homeToken: string) => {
    homeTokens.push(homeToken);
    if (answer) return answer();
    return Promise.resolve({
      token: `mail-${homeTokens.length}`,
      expiresAt: now.value + 300_000,
      address: 'ewa@example.com',
    });
  };
  return Object.assign(exchange, { homeTokens });
}

describe('session tokens', () => {
  it('reuses fresh tokens, refreshes near expiry and serialises concurrent refreshes', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    expect(await ctx.sessions.accessToken(result.sessionId, idp.oidc)).toBe('at-1');
    ctx.now.value += 300_000 - REFRESH_MARGIN_MS + 1;
    const [first, second, third] = await Promise.all([
      ctx.sessions.accessToken(result.sessionId, idp.oidc),
      ctx.sessions.accessToken(result.sessionId, idp.oidc),
      ctx.sessions.accessToken(result.sessionId, idp.oidc),
    ]);
    expect([first, second, third]).toEqual(['at-2', 'at-2', 'at-2']);
    const refreshes = idp.calls
      .filter((call) => call['grant_type'] === 'refresh_token')
      .map((call) => call['refresh_token']);
    expect(refreshes).toEqual(['rt-1']);
    expect(idp.calls.at(-1)).not.toHaveProperty('resource');
  });

  it('exchanges the Home token for a mail token, keeps it until near expiry and stores the mailbox', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    const exchange = mailTokens(ctx.now);
    expect(await ctx.sessions.mailToken(result.sessionId, idp.oidc, exchange)).toEqual({
      token: 'mail-1',
      mailbox: 'ewa@example.com',
    });
    expect(await ctx.sessions.mailToken(result.sessionId, idp.oidc, exchange)).toEqual({
      token: 'mail-1',
      mailbox: 'ewa@example.com',
    });
    expect(exchange.homeTokens).toEqual(['at-1']);
    expect(await ctx.sessions.get(result.sessionId)).toMatchObject({ mailbox: 'ewa@example.com' });
    ctx.now.value += 300_000 - REFRESH_MARGIN_MS + 1;
    expect((await ctx.sessions.mailToken(result.sessionId, idp.oidc, exchange)).token).toBe('mail-2');
    // The Home token of the double lives as long as the mail token, so it was refreshed too.
    expect(exchange.homeTokens).toEqual(['at-1', 'at-2']);
  });

  it('keeps the rotated refresh token when a mail token is saved during a refresh', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    ctx.now.value += 900_000;
    await Promise.all([
      ctx.sessions.mailToken(result.sessionId, idp.oidc, mailTokens(ctx.now)),
      ctx.sessions.accessToken(result.sessionId, idp.oidc),
    ]);
    const session = await ctx.sessions.get(result.sessionId);
    expect(session).toMatchObject({ refreshToken: 'rt-2', mailbox: 'ewa@example.com' });
    expect(await ctx.sessions.accessToken(result.sessionId, idp.oidc)).toBe('at-2');
  });

  it('passes exchange refusals on and requires a session', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    const none = mailTokens(ctx.now, () => Promise.reject(new NoMailboxError()));
    await expect(ctx.sessions.mailToken(result.sessionId, idp.oidc, none)).rejects.toBeInstanceOf(
      NoMailboxError,
    );
    await expect(ctx.sessions.mailToken('gone', idp.oidc, none)).rejects.toBeInstanceOf(SessionExpiredError);
    expect(new NoMailboxError().name).toBe('NoMailboxError');
  });

  it('ends the session when refreshing is impossible', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    ctx.now.value += 1_000_000;
    idp.failNextToken('invalid_grant');
    await expect(ctx.sessions.accessToken(result.sessionId, idp.oidc)).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
    expect(await ctx.sessions.get(result.sessionId)).toBeNull();
    await expect(ctx.sessions.accessToken('gone', idp.oidc)).rejects.toBeInstanceOf(SessionExpiredError);

    const noRefresh = await ctx.sessions.create({
      subject: 's',
      email: '',
      name: '',
      idToken: 'x',
      refreshToken: null,
      access: {},
      createdAt: 0,
    });
    await expect(ctx.sessions.accessToken(noRefresh, idp.oidc)).rejects.toBeInstanceOf(SessionExpiredError);
  });

  it('keeps the session when Home fails to refresh for a reason other than a refused grant', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    ctx.now.value += 1_000_000;
    idp.failNextToken('temporarily_unavailable');
    await expect(ctx.sessions.accessToken(result.sessionId, idp.oidc)).rejects.toMatchObject({
      name: 'OidcError',
      code: 'temporarily_unavailable',
    });
    expect(await ctx.sessions.get(result.sessionId)).not.toBeNull();
    expect(await ctx.sessions.accessToken(result.sessionId, idp.oidc)).toBe('at-2');
  });

  it('ends a session at its lifetime counted from sign-in, however often it is used', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    ctx.now.value += 3_000_000;
    expect(await ctx.sessions.accessToken(result.sessionId, idp.oidc)).toBe('at-2');
    ctx.now.value += 600_000;
    expect(await ctx.sessions.get(result.sessionId)).toBeNull();
    await expect(ctx.sessions.accessToken(result.sessionId, idp.oidc)).rejects.toBeInstanceOf(
      SessionExpiredError,
    );
  });

  it('treats undecryptable records and missing cookies as signed out', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const id = await ctx.sessions.create({
      subject: 's',
      email: '',
      name: '',
      idToken: 'x',
      refreshToken: null,
      access: {},
      createdAt: 0,
    });
    const rotated = new SessionStore(ctx.kv, randomBytes(32), 3600);
    expect(await rotated.get(id)).toBeNull();
    expect(await ctx.sessions.get(undefined)).toBeNull();
    expect(ctx.sessions.ttl).toBe(3600);
  });

  it('fails waiting requests when the session disappears during a refresh', async () => {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    ctx.now.value += 1_000_000;
    const first = ctx.sessions.accessToken(result.sessionId, idp.oidc);
    const second = ctx.sessions.mailToken(result.sessionId, idp.oidc, mailTokens(ctx.now));
    await first;
    await ctx.sessions.destroy(result.sessionId);
    await expect(second).rejects.toBeInstanceOf(SessionExpiredError);
  });
});

describe('mail tokens of the control plane', () => {
  function control(status: number, body: unknown = {}) {
    const seen: { url: string; authorization: string | null; method: string }[] = [];
    const exchange = controlPlaneMailTokens(
      'http://127.0.0.1:13002/',
      ((input: RequestInfo | URL, init?: RequestInit) => {
        seen.push({
          url: String(input),
          authorization: new Headers(init?.headers).get('authorization'),
          method: init?.method ?? 'GET',
        });
        return Promise.resolve(Response.json(body, { status }));
      }) as typeof fetch,
      () => 1_000,
    );
    return { exchange, seen };
  }

  it('posts the Home token and returns the mail token with its expiry and mailbox', async () => {
    const { exchange, seen } = control(200, {
      access_token: 'm',
      expires_in: 300,
      address: 'ewa@example.com',
    });
    expect(await exchange('home-token')).toEqual({
      token: 'm',
      expiresAt: 301_000,
      address: 'ewa@example.com',
    });
    expect(seen).toEqual([
      { url: 'http://127.0.0.1:13002/v1/me/mail-token', authorization: 'Bearer home-token', method: 'POST' },
    ]);
  });

  it('turns refusals into an ended session, a missing mailbox or an error', async () => {
    await expect(control(401).exchange('t')).rejects.toBeInstanceOf(SessionExpiredError);
    await expect(control(403).exchange('t')).rejects.toBeInstanceOf(SessionExpiredError);
    await expect(control(409).exchange('t')).rejects.toBeInstanceOf(NoMailboxError);
    await expect(control(502).exchange('t')).rejects.toThrow('HTTP 502');
    await expect(control(200, { access_token: '' }).exchange('t')).rejects.toThrow();
    expect(typeof controlPlaneMailTokens('http://127.0.0.1:13002')).toBe('function');
  });
});

describe('JMAP proxy', () => {
  async function proxyContext(upstream: (url: string, init: RequestInit) => Response) {
    const idp = await provider();
    const ctx = context(idp.oidc);
    const { result } = await signIn(idp, ctx);
    const seen: { url: string; init: RequestInit }[] = [];
    return {
      seen,
      sessionId: result.sessionId,
      base: {
        sessions: ctx.sessions,
        oidc: idp.oidc,
        mailTokens: mailTokens(ctx.now),
        jmapUrl: 'http://127.0.0.1:12080/',
        publicOrigin: PUBLIC,
        fetch: ((input: RequestInfo | URL, init?: RequestInit) => {
          seen.push({ url: String(input), init: init ?? {} });
          return Promise.resolve(upstream(String(input), init ?? {}));
        }) as typeof fetch,
      },
    };
  }

  it('forwards allowed JMAP paths with the session token and filters headers both ways', async () => {
    const { seen, sessionId, base } = await proxyContext(
      () =>
        new Response('{"ok":true}', {
          status: 200,
          headers: { 'content-type': 'application/json', 'set-cookie': 'x=1', server: 'stalwart' },
        }),
    );
    const request = new Request(`${PUBLIC}/bff/jmap/`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: PUBLIC,
        'x-requested-with': 'nexus',
        cookie: 'a=b',
      },
      body: '{"using":[]}',
    });
    const response = await proxyJmap(request, { ...base, sessionId });
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(seen[0]?.url).toBe('http://127.0.0.1:12080/jmap/');
    const headers = seen[0]?.init.headers as Headers;
    expect(headers.get('authorization')).toBe('Bearer mail-1');
    expect(headers.get('cookie')).toBeNull();
    const download = await proxyJmap(
      new Request(`${PUBLIC}/bff/jmap/download/a1/b1/plik.pdf?accept=application%2Fpdf`),
      { ...base, sessionId },
    );
    expect(download.status).toBe(200);
    expect(seen[1]?.url).toBe('http://127.0.0.1:12080/jmap/download/a1/b1/plik.pdf?accept=application%2Fpdf');
    expect(download.headers.get('content-disposition')).toBe('attachment');
    expect(download.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox");
    expect(response.headers.get('content-security-policy')).toBeNull();
  });

  it('serves attachments as downloads, never as pages of the webmail origin', async () => {
    const { sessionId, base } = await proxyContext(
      () =>
        new Response('<script>alert(1)</script>', {
          status: 200,
          headers: { 'content-type': 'text/html', 'content-disposition': 'inline; filename="a.html"' },
        }),
    );
    const download = await proxyJmap(
      new Request(`${PUBLIC}/bff/jmap/download/a1/b1/a.html?accept=text%2Fhtml`),
      {
        ...base,
        sessionId,
      },
    );
    expect(download.headers.get('content-disposition')).toBe('attachment; filename="a.html"');
    expect(download.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox");
    expect(download.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('keeps redirects of the mail server on the webmail origin', async () => {
    const { sessionId, base } = await proxyContext(
      () =>
        new Response(null, {
          status: 307,
          headers: { location: 'https://mail.example.com/jmap/session?x=1' },
        }),
    );
    const response = await proxyJmap(new Request(`${PUBLIC}/bff/.well-known/jmap`), { ...base, sessionId });
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(`${PUBLIC}/bff/jmap/session?x=1`);
  });

  it('reports a token refused by the mail server without asking to sign in again', async () => {
    const { sessionId, base } = await proxyContext(() => new Response(null, { status: 401 }));
    const response = await proxyJmap(new Request(`${PUBLIC}/bff/jmap/session`), { ...base, sessionId });
    expect(response.status).toBe(502);
  });

  it('refuses other paths, cross-site writes and missing or expired sessions', async () => {
    const { base, sessionId } = await proxyContext(() => new Response(null, { status: 200 }));
    expect((await proxyJmap(new Request(`${PUBLIC}/api/principal`), { ...base, sessionId })).status).toBe(
      404,
    );
    const forged = new Request(`${PUBLIC}/bff/jmap/`, {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'x-requested-with': 'nexus' },
      body: '{}',
    });
    expect((await proxyJmap(forged, { ...base, sessionId })).status).toBe(403);
    expect(
      crossSiteRejected(
        new Request(`${PUBLIC}/bff/jmap/`, { method: 'POST', headers: { origin: PUBLIC } }),
        PUBLIC,
      ),
    ).toBe(true);
    expect(
      (await proxyJmap(new Request(`${PUBLIC}/bff/jmap/session`), { ...base, sessionId: undefined })).status,
    ).toBe(401);
    expect(
      (await proxyJmap(new Request(`${PUBLIC}/bff/.well-known/jmap`), { ...base, sessionId: 'expired' }))
        .status,
    ).toBe(401);
  });

  it('answers 409 for an account without a mailbox', async () => {
    const { base, sessionId } = await proxyContext(() => new Response(null, { status: 200 }));
    const none = { ...base, mailTokens: (() => Promise.reject(new NoMailboxError())) as MailTokenExchange };
    const response = await proxyJmap(new Request(`${PUBLIC}/bff/jmap/session`), { ...none, sessionId });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ title: 'The account has no mailbox yet' });
  });

  it('passes unexpected failures of the session store on', async () => {
    const { base, sessionId } = await proxyContext(() => new Response(null, { status: 200 }));
    const broken = {
      ...base,
      sessions: { mailToken: () => Promise.reject(new Error('valkey down')) } as unknown as SessionStore,
    };
    await expect(
      proxyJmap(new Request(`${PUBLIC}/bff/jmap/session`), { ...broken, sessionId }),
    ).rejects.toThrow('valkey down');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
