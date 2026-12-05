// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/server/admin.test.ts
// Responsibility:   Implements admin.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { type OidcClient, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';
import { COOKIES } from './cookies';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { localeFromAcceptLanguage } from '@nexus-mail/i18n';
import { type AdminProxyContext, proxyAdmin } from './admin-proxy';
import { AdminConfigSchema } from './config';
import { admin } from './handlers';
import { runtime, useRuntime } from './runtime';

const ORIGIN = 'https://admin.example.com';
const ORG = '0b6c7a2e-8d1f-4c3a-9e5b-1a2b3c4d5e6f';

function context(
  overrides: Partial<AdminProxyContext> = {},
  upstream: Response = Response.json({ roles: [] }),
) {
  const accessToken = vi.fn().mockResolvedValue('portal-token');
  const fetchImpl = vi.fn().mockResolvedValue(upstream);
  const value: AdminProxyContext = {
    sessions: { accessToken } as unknown as SessionStore,
    oidc: {} as OidcClient,
    adminApiUrl: 'http://127.0.0.1:13004/',
    publicOrigin: ORIGIN,
    sessionId: 's1',
    fetch: fetchImpl as typeof fetch,
    ...overrides,
  };
  return { value, accessToken, fetchImpl };
}

const csrf = { origin: ORIGIN, 'x-requested-with': 'nexus' };

describe('proxyAdmin', () => {
  it('forwards allowed reads with the portal token and query string', async () => {
    const { value, accessToken, fetchImpl } = context();
    const response = await proxyAdmin(
      new Request(`${ORIGIN}/api/admin/organizations/${ORG}/users?query=a`),
      `organizations/${ORG}/users`,
      value,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(accessToken).toHaveBeenCalledWith('s1', value.oidc);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`http://127.0.0.1:13004/v1/organizations/${ORG}/users?query=a`);
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer portal-token');
    expect(init.body).toBeUndefined();
  });

  it('forwards writes with their body and passes problems and empty answers through', async () => {
    const forbidden = new Response('{"status":403}', {
      status: 403,
      headers: { 'content-type': 'application/problem+json' },
    });
    const put = new Request(`${ORIGIN}/api/admin/x`, {
      method: 'PUT',
      headers: csrf,
      body: '{"role":"owner"}',
    });
    const refused = await proxyAdmin(put, `organizations/${ORG}/admins/u2`, context({}, forbidden).value);
    expect(refused.status).toBe(403);
    expect(refused.headers.get('content-type')).toBe('application/problem+json');
    const empty = context({}, new Response(null, { status: 204 }));
    const removed = await proxyAdmin(
      new Request(`${ORIGIN}/api/admin/x`, { method: 'DELETE', headers: csrf }),
      `organizations/${ORG}/admins/u2`,
      empty.value,
    );
    expect(removed.status).toBe(204);
    for (const dots of ['.', '..']) {
      const escaped = context({}, new Response(null, { status: 204 }));
      const response = await proxyAdmin(
        new Request(`${ORIGIN}/api/admin/x`, { method: 'DELETE', headers: csrf }),
        `organizations/${ORG}/admins/${dots}`,
        escaped.value,
      );
      expect(response.status).toBe(404);
      expect(escaped.fetchImpl).not.toHaveBeenCalled();
    }
    const post = context({}, Response.json({ name: 'a.example' }, { status: 201 }));
    await proxyAdmin(
      new Request(`${ORIGIN}/api/admin/x`, { method: 'POST', headers: csrf, body: '{"name":"a.example"}' }),
      `organizations/${ORG}/domains`,
      post.value,
    );
    expect((post.fetchImpl.mock.calls[0] as [string, RequestInit])[1].body).toBe('{"name":"a.example"}');
  });

  it('allows only the quarantine paths of an organization', async () => {
    const reach = async (method: string, path: string) =>
      (
        await proxyAdmin(
          new Request(`${ORIGIN}/api/admin/x`, { method, headers: csrf }),
          path,
          context({}, new Response(null, { status: 204 })).value,
        )
      ).status;
    expect(await reach('GET', `organizations/${ORG}/quarantine`)).toBe(204);
    expect(await reach('POST', `organizations/${ORG}/quarantine/m1/e1/release`)).toBe(204);
    expect(await reach('DELETE', `organizations/${ORG}/quarantine/m1/e1`)).toBe(204);
    expect(await reach('DELETE', `organizations/${ORG}/quarantine/m1/e1/release`)).toBe(404);
    expect(await reach('POST', `organizations/${ORG}/quarantine/m1/../e1/release`)).toBe(404);
  });

  it('allows only the shared-mailbox paths of an organization', async () => {
    const reach = async (method: string, path: string) =>
      (
        await proxyAdmin(
          new Request(`${ORIGIN}/api/admin/x`, { method, headers: csrf }),
          path,
          context({}, new Response(null, { status: 204 })).value,
        )
      ).status;
    const base = `organizations/${ORG}/shared-mailboxes`;
    expect(await reach('GET', base)).toBe(204);
    expect(await reach('POST', base)).toBe(204);
    expect(await reach('DELETE', `${base}/s1`)).toBe(204);
    expect(await reach('PUT', `${base}/s1/members`)).toBe(204);
    expect(await reach('DELETE', `${base}/s1/members/m1`)).toBe(204);
    expect(await reach('PUT', `${base}/s1`)).toBe(404);
    expect(await reach('DELETE', `${base}/s1/../members/m1`)).toBe(404);
  });

  it('allows the organization list and its creation; sign-in policy and account blocking belong to Home', async () => {
    const reach = async (method: string, path: string) =>
      (
        await proxyAdmin(
          new Request(`${ORIGIN}/api/admin/x`, { method, headers: csrf }),
          path,
          context({}, new Response(null, { status: 204 })).value,
        )
      ).status;
    const user = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
    expect(await reach('GET', 'organizations')).toBe(204);
    expect(await reach('POST', 'organizations')).toBe(204);
    expect(await reach('DELETE', 'organizations')).toBe(404);
    expect(await reach('GET', `organizations/${ORG}/users/${user}/mailboxes`)).toBe(204);
    // The account lookup for a personal mailbox is gone from the portal (ADR-0106).
    expect(await reach('GET', `organizations/${ORG}/accounts/lookup`)).toBe(404);
    expect(await reach('POST', `organizations/${ORG}/accounts/lookup`)).toBe(404);
    expect(await reach('GET', `organizations/${ORG}/accounts`)).toBe(404);
    expect(await reach('GET', `users/${user}/mailboxes`)).toBe(404);
    expect(await reach('POST', `users/${user}/disable`)).toBe(404);
    expect(await reach('GET', `organizations/${ORG}/policy`)).toBe(404);
    expect(await reach('PUT', `organizations/${ORG}/policy`)).toBe(404);
    expect(await reach('PUT', `organizations/${ORG}/retention`)).toBe(204);
    expect(await reach('PUT', `organizations/${ORG}/assistant-policy`)).toBe(404);
    expect(await reach('GET', `organizations/${ORG}/assistant-policy`)).toBe(404);
  });

  it('allows the DNS wizard, reports, mailbox management and platform paths, and nothing around them', async () => {
    const reach = async (method: string, path: string) =>
      (
        await proxyAdmin(
          new Request(`${ORIGIN}/api/admin/x`, { method, headers: csrf }),
          path,
          context({}, new Response(null, { status: 204 })).value,
        )
      ).status;
    const org = `organizations/${ORG}`;
    const user = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
    expect(await reach('GET', `${org}/domains/a.example/dns`)).toBe(204);
    expect(await reach('POST', `${org}/domains/a.example/verify`)).toBe(204);
    expect(await reach('POST', `${org}/domains/a.example/dkim/rotate`)).toBe(204);
    expect(await reach('DELETE', `${org}/domains/a.example`)).toBe(204);
    expect(await reach('GET', `${org}/domains/a.example/reports/dmarc`)).toBe(204);
    expect(await reach('GET', `${org}/domains/a.example/reports/tls`)).toBe(204);
    expect(await reach('GET', `${org}/domains/a.example/reports/other`)).toBe(404);
    expect(await reach('PUT', `${org}/domains/a.example/verify`)).toBe(404);
    expect(await reach('DELETE', `${org}/domains/.../dns`)).toBe(404);
    expect(await reach('GET', `${org}/domains/.a.example/dns`)).toBe(404);
    // Sending limits, the quota, creating a personal mailbox and the account lookup no longer exist (ADR-0106, ADR-0107).
    expect(await reach('GET', `${org}/limits`)).toBe(404);
    expect(await reach('PUT', `${org}/limits`)).toBe(404);
    expect(await reach('GET', 'mailboxes/m1/limits')).toBe(404);
    expect(await reach('PUT', 'mailboxes/m1/limits')).toBe(404);
    expect(await reach('PUT', 'mailboxes/m1/quota')).toBe(404);
    expect(await reach('GET', `${org}/accounts/lookup`)).toBe(404);
    expect(await reach('DELETE', 'mailboxes/m1')).toBe(204);
    expect(await reach('DELETE', 'mailboxes/../x')).toBe(404);
    expect(await reach('POST', `${org}/users/${user}/mailboxes`)).toBe(404);
    expect(await reach('PUT', 'mailboxes/m1/suspended')).toBe(204);
    expect(await reach('GET', 'platform/monitoring')).toBe(204);
    expect(await reach('GET', 'platform/audit')).toBe(204);
    expect(await reach('GET', 'platform/security-events')).toBe(204);
    expect(await reach('POST', 'platform/security-events')).toBe(404);
    expect(await reach('GET', 'platform/queue')).toBe(204);
    expect(await reach('DELETE', 'platform/queue/q1')).toBe(204);
    expect(await reach('GET', 'platform/admins')).toBe(204);
    expect(await reach('PUT', 'platform/admins/ops')).toBe(204);
    expect(await reach('DELETE', 'platform/admins/ops')).toBe(204);
    expect(await reach('PUT', 'platform/admins/..')).toBe(404);
    expect(await reach('POST', 'platform/queue')).toBe(404);
    expect(await reach('GET', 'platform/secrets')).toBe(404);
  });

  it('refuses unknown paths, cross-site writes and missing sessions', async () => {
    expect(
      (await proxyAdmin(new Request(`${ORIGIN}/api/admin/x`), 'internal/secrets', context().value)).status,
    ).toBe(404);
    expect(
      (await proxyAdmin(new Request(`${ORIGIN}/api/admin/x`, { method: 'DELETE' }), 'me', context().value))
        .status,
    ).toBe(404);
    const crossSite = new Request(`${ORIGIN}/api/admin/x`, {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
    });
    expect((await proxyAdmin(crossSite, 'organizations', context().value)).status).toBe(403);
    expect(
      (await proxyAdmin(new Request(`${ORIGIN}/api/admin/x`), 'me', context({ sessionId: undefined }).value))
        .status,
    ).toBe(401);
  });

  it('asks to sign in again when the session expired and rethrows other failures', async () => {
    const expired = context();
    expired.accessToken.mockRejectedValue(new SessionExpiredError());
    expect((await proxyAdmin(new Request(`${ORIGIN}/api/admin/me`), 'me', expired.value)).status).toBe(401);
    const broken = context();
    broken.accessToken.mockRejectedValue(new Error('valkey down'));
    await expect(proxyAdmin(new Request(`${ORIGIN}/api/admin/me`), 'me', broken.value)).rejects.toThrow(
      'valkey down',
    );
  });

  it('reports a refused session token as a gateway problem and answers without a content type', async () => {
    expect(
      (
        await proxyAdmin(
          new Request(`${ORIGIN}/api/admin/me`),
          'me',
          context({}, new Response(null, { status: 401 })).value,
        )
      ).status,
    ).toBe(502);
    const bare = await proxyAdmin(
      new Request(`${ORIGIN}/api/admin/me`),
      'me',
      context({}, new Response('x', { status: 200, headers: {} })).value,
    );
    expect(bare.headers.get('content-type')).toBe('text/plain;charset=UTF-8');
  });

  it('uses the platform fetch by default', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue(Response.json({ roles: [] }));
    try {
      const { value } = context();
      delete value.fetch;
      expect((await proxyAdmin(new Request(`${ORIGIN}/api/admin/me`), 'me', value)).status).toBe(200);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('runtime and handlers', () => {
  afterEach(() => {
    useRuntime(null);
  });

  it('routes the portal API through the session of the request', async () => {
    const accessToken = vi.fn().mockResolvedValue('t');
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ roles: [] }));
    useRuntime({
      auth: {
        sessions: { accessToken } as unknown as SessionStore,
        oidc: {} as OidcClient,
        key: randomBytes(32),
        publicUrl: ORIGIN,
      },
      adminApiUrl: 'http://127.0.0.1:13004',
      homeAccountUrl: 'https://home.example.com/account',
      publicOrigin: ORIGIN,
      fetch: fetchImpl as typeof fetch,
    });
    const response = await admin(
      new Request(`${ORIGIN}/api/admin/me`, { headers: { cookie: `${COOKIES.session}=s9` } }),
      'me',
    );
    expect(response.status).toBe(200);
    const withoutFetch = { ...runtime() };
    delete withoutFetch.fetch;
    useRuntime(withoutFetch);
    expect((await admin(new Request(`${ORIGIN}/api/admin/me`), 'me')).status).toBe(401);
  });

  it('builds the runtime from the environment once with the Nexus Mail scopes of Home', () => {
    const environment = process.env;
    process.env = {
      ...environment,
      PUBLIC_URL: ORIGIN,
      HOME_ISSUER: 'https://home.example.com',
      ADMIN_API_URL: 'http://127.0.0.1:13004',
      VALKEY_URL: 'redis://127.0.0.1:1',
      SESSION_KEY: randomBytes(32).toString('base64'),
      TRUSTED_PROXY_HOPS: '2',
    };
    try {
      const first = runtime();
      expect(runtime()).toBe(first);
      expect(first.auth.scope).toBeUndefined();
      expect(first.publicOrigin).toBe(ORIGIN);
      expect(first.homeAccountUrl).toBe('https://home.example.com/account');
      // The sign-in routes are limited with counters in the Valkey of the sessions.
      expect(first.limits?.hops).toBe(2);
      expect(first.limits?.counters).toBe((first.auth.sessions as unknown as { kv: unknown }).kv);
      (first.auth.sessions as unknown as { kv: { disconnect: () => void } }).kv.disconnect();
    } finally {
      process.env = environment;
    }
  });

  it('picks the interface language from the browser', () => {
    expect(localeFromAcceptLanguage('en-GB,en;q=0.8')).toBe('en');
    expect(localeFromAcceptLanguage('pl-PL')).toBe('pl');
    expect(localeFromAcceptLanguage(null)).toBe('pl');
  });

  it('keeps administrator sessions short', () => {
    const base = {
      PUBLIC_URL: ORIGIN,
      HOME_ISSUER: 'https://a.example',
      ADMIN_API_URL: 'http://127.0.0.1:13004',
      VALKEY_URL: 'redis://127.0.0.1:1',
      SESSION_KEY: randomBytes(32).toString('base64'),
    };
    expect(AdminConfigSchema.parse(base)).toMatchObject({
      SESSION_TTL_DAYS: 1,
      OIDC_CLIENT_ID: 'nexus-mail-admin',
    });
    expect(() => AdminConfigSchema.parse({ ...base, SESSION_TTL_DAYS: '30' })).toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
