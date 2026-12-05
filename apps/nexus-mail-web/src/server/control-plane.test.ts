// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/control-plane.test.ts
// Responsibility:   Implements control-plane.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type OidcClient, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';
import { describe, expect, it, vi } from 'vitest';
import { type ControlPlaneContext, externalAccountCallback, proxyControlPlane } from './control-plane';

const ORIGIN = 'https://mail.example.com';
const ID = '3f2b8c9e-7d1a-4c5e-9b0a-1a2b3c4d5e6f';
const SAME_SITE = { origin: ORIGIN, 'x-requested-with': 'nexus' };

function context(overrides: Partial<ControlPlaneContext> = {}, upstream?: Response) {
  const accessToken = vi.fn().mockResolvedValue('home-token');
  const fetchImpl = vi
    .fn()
    .mockResolvedValue(
      upstream ?? Response.json([{ id: ID }], { headers: { 'content-type': 'application/json' } }),
    );
  const value: ControlPlaneContext = {
    sessions: { accessToken } as unknown as SessionStore,
    oidc: {} as OidcClient,
    controlPlaneUrl: 'http://127.0.0.1:13002/',
    publicOrigin: ORIGIN,
    sessionId: 's1',
    fetch: fetchImpl as typeof fetch,
    ...overrides,
  };
  return { value, accessToken, fetchImpl };
}

const request = (method: string, path: string, headers: Record<string, string> = SAME_SITE, body?: string) =>
  new Request(`${ORIGIN}/api/control/${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    // A GET or HEAD request cannot carry a body (the runtime refuses to build it); the tables below pass one for all.
    ...(body === undefined || method === 'GET' || method === 'HEAD' ? {} : { body }),
  });

describe('proxyControlPlane', () => {
  it('forwards a listed route with the session token and the query string', async () => {
    const { value, fetchImpl, accessToken } = context();
    const response = await proxyControlPlane(
      request('GET', `external-accounts/${ID}/messages?folderId=INBOX&limit=10`),
      `external-accounts/${ID}/messages`,
      value,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual([{ id: ID }]);
    expect(accessToken).toHaveBeenCalledWith('s1', value.oidc);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`http://127.0.0.1:13002/v1/me/external-accounts/${ID}/messages?folderId=INBOX&limit=10`);
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer home-token');
    expect(init.body).toBeUndefined();
  });

  it('forwards bodies of state changes and empty answers', async () => {
    const { value, fetchImpl } = context({}, new Response(null, { status: 204 }));
    const response = await proxyControlPlane(
      request('POST', `external-accounts/${ID}/actions`, SAME_SITE, '{"a":1}'),
      `external-accounts/${ID}/actions`,
      value,
    );
    expect(response.status).toBe(204);
    expect((fetchImpl.mock.calls[0] as [string, RequestInit])[1].body).toBe('{"a":1}');
  });

  it.each([
    ['GET', 'external-accounts'],
    ['POST', 'external-accounts'],
    ['GET', 'external-accounts/capabilities'],
    ['GET', 'external-accounts/discovery'],
    ['GET', 'external-accounts/unified'],
    ['POST', 'external-accounts/unified/actions'],
    ['POST', 'external-accounts/oauth/start'],
    ['POST', 'external-accounts/oauth/cancel'],
    ['GET', `external-accounts/${ID}/folders`],
    ['GET', `external-accounts/${ID}/messages/abc%2Fdef`],
    ['POST', `external-accounts/${ID}/send`],
    ['PUT', `external-accounts/${ID}/password`],
    ['PUT', `external-accounts/${ID}/name`],
    ['DELETE', `external-accounts/${ID}`],
  ])('allows %s %s', async (method, path) => {
    const { value } = context();
    expect((await proxyControlPlane(request(method, path, SAME_SITE, '{}'), path, value)).status).toBe(200);
  });

  it.each([
    ['POST', 'external-accounts/oauth/complete'],
    ['GET', 'mail-token'],
    ['POST', 'mail-token'],
    ['GET', 'mailboxes'],
    ['GET', 'external-accounts/not-an-id/folders'],
    ['PATCH', 'external-accounts'],
    ['GET', `external-accounts/${ID}/../mailboxes`],
    ['GET', 'assistant-policy'],
    ['PUT', 'assistant-policy'],
  ])('refuses %s %s', async (method, path) => {
    const { value, fetchImpl } = context();
    expect((await proxyControlPlane(request(method, path, SAME_SITE, '{}'), path, value)).status).toBe(404);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('refuses cross-site changes and anonymous calls', async () => {
    const forged = await proxyControlPlane(
      request(
        'POST',
        'external-accounts',
        { origin: 'https://evil.example', 'x-requested-with': 'nexus' },
        '{}',
      ),
      'external-accounts',
      context().value,
    );
    expect(forged.status).toBe(403);
    const anonymous = await proxyControlPlane(
      request('GET', 'external-accounts'),
      'external-accounts',
      context({ sessionId: undefined }).value,
    );
    expect(anonymous.status).toBe(401);
  });

  it('asks to sign in again for an expired session and rethrows other failures', async () => {
    const expired = context();
    expired.accessToken.mockRejectedValue(new SessionExpiredError());
    expect(
      (await proxyControlPlane(request('GET', 'external-accounts'), 'external-accounts', expired.value))
        .status,
    ).toBe(401);
    const broken = context();
    broken.accessToken.mockRejectedValue(new Error('valkey down'));
    await expect(
      proxyControlPlane(request('GET', 'external-accounts'), 'external-accounts', broken.value),
    ).rejects.toThrow('valkey down');
  });

  it('reports a refused token and an unreachable service as gateway problems', async () => {
    const refused = context({}, new Response(null, { status: 401 }));
    expect(
      (await proxyControlPlane(request('GET', 'external-accounts'), 'external-accounts', refused.value))
        .status,
    ).toBe(502);
    const down = context();
    down.fetchImpl.mockRejectedValue(new Error('ECONNREFUSED'));
    expect(
      (await proxyControlPlane(request('GET', 'external-accounts'), 'external-accounts', down.value)).status,
    ).toBe(502);
  });

  it('passes problem documents and statuses of the control plane through', async () => {
    const problem = new Response('{"type":"x"}', {
      status: 409,
      headers: { 'content-type': 'application/problem+json' },
    });
    const response = await proxyControlPlane(
      request('GET', 'external-accounts'),
      'external-accounts',
      context({}, problem).value,
    );
    expect(response.status).toBe(409);
    expect(response.headers.get('content-type')).toBe('application/problem+json');
  });

  it('uses the platform fetch by default', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('[]'));
    try {
      const { value } = context();
      delete value.fetch;
      expect(
        (await proxyControlPlane(request('GET', 'external-accounts'), 'external-accounts', value)).status,
      ).toBe(200);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('externalAccountCallback', () => {
  const callback = (query: string) => new Request(`${ORIGIN}/auth/external/callback?${query}`);

  it('hands the code to the control plane and returns to the mailbox', async () => {
    const { value, fetchImpl } = context({}, new Response('{}', { status: 200 }));
    const response = await externalAccountCallback(callback('code=c1&state=s1'), value);
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(`${ORIGIN}/?external=added`);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:13002/v1/me/external-accounts/oauth/complete');
    expect(init.body).toBe('{"state":"s1","code":"c1"}');
  });

  it('cancels the request when the person declined at the provider', async () => {
    const { value, fetchImpl } = context({}, new Response(null, { status: 204 }));
    const response = await externalAccountCallback(callback('error=access_denied&state=s1'), value);
    expect(response.headers.get('location')).toBe(`${ORIGIN}/?external=cancelled`);
    expect((fetchImpl.mock.calls[0] as [string, RequestInit])[0]).toContain('oauth/cancel');
    const noCode = await externalAccountCallback(callback('state=s1'), context().value);
    expect(noCode.headers.get('location')).toBe(`${ORIGIN}/?external=cancelled`);
  });

  it('reports failures without leaking details', async () => {
    const refused = context({}, new Response('{}', { status: 422 }));
    expect(
      (await externalAccountCallback(callback('code=c&state=s'), refused.value)).headers.get('location'),
    ).toBe(`${ORIGIN}/?external=failed`);
    const down = context();
    down.fetchImpl.mockRejectedValue(new Error('down'));
    expect(
      (await externalAccountCallback(callback('code=c&state=s'), down.value)).headers.get('location'),
    ).toBe(`${ORIGIN}/?external=failed`);
    expect((await externalAccountCallback(callback('code=c'), context().value)).headers.get('location')).toBe(
      `${ORIGIN}/?external=failed`,
    );
  });

  it('sends a person without a session to sign in', async () => {
    const response = await externalAccountCallback(
      callback('code=c&state=s'),
      context({ sessionId: undefined }).value,
    );
    expect(response.headers.get('location')).toBe(`${ORIGIN}/auth/login`);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
