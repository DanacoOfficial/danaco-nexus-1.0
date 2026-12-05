// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/handlers.test.ts
// Responsibility:   Implements handlers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { LOGIN_COOKIE, SESSION_COOKIE } from '@nexus-mail/bff';
import { assistant, callback, jmap, login, me, register, signOut } from './handlers';
import { OidcClient } from '@nexus-mail/bff';
import { runtime, useRuntime } from './runtime';
import { type KeyValue, SessionStore } from '@nexus-mail/bff';

const PUBLIC = 'https://mail.example.com';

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

function install(oidc: Partial<OidcClient>) {
  const key = randomBytes(32);
  const sessions = new SessionStore(new MemoryKv(), key, 3600);
  const upstream: string[] = [];
  useRuntime({
    auth: {
      oidc: oidc as OidcClient,
      sessions,
      key,
      publicUrl: PUBLIC,
    },
    mailTokens: () =>
      Promise.resolve({ token: 'mail-token', expiresAt: Date.now() + 300_000, address: 'jan@example.com' }),
    jmapUrl: 'http://127.0.0.1:12080',
    publicOrigin: PUBLIC,
    accountCenterUrl: 'https://mail.example.com/skrzynki',
    controlPlaneUrl: 'http://127.0.0.1:13002',
    assistantUrl: null,
    fetch: (input: RequestInfo | URL) => {
      upstream.push(String(input));
      return Promise.resolve(Response.json({ ok: true }));
    },
  });
  return { sessions, upstream };
}

afterEach(() => {
  useRuntime(null);
});

describe('route handlers', () => {
  it('starts the login with a transaction cookie and a return path', async () => {
    install({ authorizationUrl: () => Promise.resolve('https://accounts.example.com/oidc/auth?x=1') });
    const response = await login(new Request(`${PUBLIC}/auth/login?returnTo=/settings`));
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://accounts.example.com/oidc/auth?x=1');
    expect(response.headers.get('set-cookie')).toContain(`${LOGIN_COOKIE}=`);
  });

  it('sends registration to the Home sign-up page and back to the authorization request', async () => {
    install({ authorizationUrl: () => Promise.resolve('https://accounts.example.com/oidc/auth?x=1') });
    const response = await register(new Request(`${PUBLIC}/auth/register`));
    expect(response.status).toBe(302);
    const target = new URL(response.headers.get('location') ?? '');
    expect(target.origin + target.pathname).toBe('https://accounts.example.com/create-account');
    expect(target.searchParams.get('next')).toBe('/oidc/auth?x=1');
    expect(response.headers.get('set-cookie')).toContain(`${LOGIN_COOKIE}=`);
  });

  it('sends a failed callback to the signed-out page and clears the transaction', async () => {
    install({});
    const response = await callback(new Request(`${PUBLIC}/auth/callback?error=access_denied`));
    expect(response.headers.get('location')).toBe(`${PUBLIC}/signed-out?reason=access_denied`);
    expect(response.headers.get('set-cookie')).toContain(`${LOGIN_COOKIE}=; Path=/`);
  });

  it('treats an unreadable transaction cookie as an expired sign-in', async () => {
    install({});
    const forged = new Request(`${PUBLIC}/auth/callback?code=c&state=s`, {
      headers: { cookie: `${LOGIN_COOKIE}=x` },
    });
    const { auth } = runtime();
    auth.key = Buffer.alloc(0);
    await expect(callback(forged)).resolves.toMatchObject({ status: 302 });
  });

  it('completes the login, reports the identity and signs out', async () => {
    const { sessions } = install({});
    const id = await sessions.create({
      subject: 'u1',
      email: 'jan@example.com',
      name: 'Jan',
      idToken: 'id',
      refreshToken: 'r',
      access: { home: { token: 'at', expiresAt: Date.now() + 300_000 } },
      createdAt: Date.now(),
    });
    const cookie = `${SESSION_COOKIE}=${id}`;
    const who = await me(new Request(`${PUBLIC}/api/me`, { headers: { cookie } }));
    expect(await who.json()).toEqual({
      signedIn: true,
      subject: 'u1',
      email: 'jan@example.com',
      name: 'Jan',
    });
    expect((await me(new Request(`${PUBLIC}/api/me`))).status).toBe(401);

    const proxied = await jmap(new Request(`${PUBLIC}/bff/jmap/session`, { headers: { cookie } }));
    expect(proxied.status).toBe(200);

    const forged = await signOut(
      new Request(`${PUBLIC}/auth/logout`, { method: 'POST', headers: { cookie } }),
    );
    expect(forged.status).toBe(403);
    runtime().auth.oidc = { logoutUrl: () => Promise.resolve(null) } as unknown as OidcClient;
    const out = await signOut(
      new Request(`${PUBLIC}/auth/logout`, {
        method: 'POST',
        headers: { cookie, origin: PUBLIC, 'x-requested-with': 'nexus' },
      }),
    );
    expect(await out.json()).toEqual({ location: `${PUBLIC}/` });
    expect(out.headers.get('set-cookie')).toContain(`${SESSION_COOKIE}=;`);
    expect(await sessions.get(id)).toBeNull();
  });

  it('issues the session cookie after a successful callback', async () => {
    const oidc = {
      authorizationUrl: (options: { state: string }) =>
        Promise.resolve(`https://idp/auth?state=${options.state}`),
      exchangeCode: () =>
        Promise.resolve({
          access_token: 'at',
          token_type: 'Bearer',
          expires_in: 300,
          refresh_token: 'rt',
          id_token: 'idt',
        }),
      verifyIdToken: () => Promise.resolve({ sub: 'u1', email: 'jan@example.com', name: 'Jan' }),
    };
    install(oidc);
    const started = await login(new Request(`${PUBLIC}/auth/login?returnTo=/calendar`));
    const transaction = String(started.headers.get('set-cookie')).split(';')[0]!;
    const state = new URL(String(started.headers.get('location'))).searchParams.get('state');
    const response = await callback(
      new Request(`${PUBLIC}/auth/callback?code=c&state=${state}`, { headers: { cookie: transaction } }),
    );
    expect(response.headers.get('location')).toBe(`${PUBLIC}/calendar`);
    const cookies = response.headers.getSetCookie();
    expect(cookies[0]).toMatch(
      new RegExp(`^${SESSION_COOKIE}=[A-Za-z0-9_-]+; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600$`),
    );
    expect(cookies[1]).toContain(`${LOGIN_COOKIE}=;`);
  });

  it('passes unexpected callback failures on', async () => {
    install({
      authorizationUrl: () => Promise.resolve('https://idp/auth'),
      exchangeCode: () => Promise.reject(new TypeError('network down')),
    });
    const started = await login(new Request(`${PUBLIC}/auth/login`));
    const transaction = String(started.headers.get('set-cookie')).split(';')[0]!;
    const { auth } = runtime();
    const state = JSON.parse(
      (await import('@nexus-mail/bff')).open(
        auth.key,
        transaction.split('=').slice(1).join('='),
        LOGIN_COOKIE,
      ),
    ) as { state: string };
    await expect(
      callback(
        new Request(`${PUBLIC}/auth/callback?code=c&state=${state.state}`, {
          headers: { cookie: transaction },
        }),
      ),
    ).rejects.toThrow('network down');
  });

  it('routes assistant requests through the BFF and reports a missing assistant', async () => {
    install({});
    const response = await assistant(
      new Request(`${PUBLIC}/api/assistant/summarize`, { method: 'POST', body: '{}' }),
      'summarize',
    );
    expect(response.status).toBe(404);
  });

  it('builds the runtime from the environment once', () => {
    useRuntime(null);
    const environment = process.env;
    process.env = {
      ...environment,
      PUBLIC_URL: PUBLIC,
      HOME_ISSUER: 'https://home.example.com',
      CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
      ACCOUNT_CENTER_URL: 'https://mail.example.com/skrzynki',
      JMAP_URL: 'http://127.0.0.1:12080',
      VALKEY_URL: 'redis://127.0.0.1:1',
      SESSION_KEY: randomBytes(32).toString('base64'),
    };
    try {
      const first = runtime();
      expect(runtime()).toBe(first);
      expect(first.publicOrigin).toBe(PUBLIC);
      expect(first.accountCenterUrl).toBe('https://mail.example.com/skrzynki');
      expect(first.auth.scope).toBeUndefined();
      (first.auth.sessions as unknown as { kv: { disconnect: () => void } }).kv.disconnect();
    } finally {
      process.env = environment;
    }
  });
});

describe('content security policy', () => {
  it('allows scripts only with the nonce and forbids foreign framing', async () => {
    const { contentSecurityPolicy, needsPagePolicy } = await import('@nexus-mail/bff');
    const production = contentSecurityPolicy('abc', false);
    expect(production).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(production).not.toContain('unsafe-eval');
    expect(production).toContain("frame-ancestors 'none'");
    expect(contentSecurityPolicy('abc', true)).toContain("'unsafe-eval'");
    expect(production).toContain('upgrade-insecure-requests');
    expect(contentSecurityPolicy('abc', false, false)).not.toContain('upgrade-insecure-requests');
    expect(needsPagePolicy('/inbox')).toBe(true);
    expect(needsPagePolicy('/api/render')).toBe(false);
    expect(needsPagePolicy('/bff/jmap/session')).toBe(false);
    expect(needsPagePolicy('/bffer')).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
