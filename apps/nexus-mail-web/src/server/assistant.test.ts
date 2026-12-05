// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/assistant.test.ts
// Responsibility:   Implements assistant.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type OidcClient, SessionExpiredError, type SessionStore } from '@nexus-mail/bff';
import { describe, expect, it, vi } from 'vitest';
import { type AssistantProxyContext, proxyAssistant } from './assistant';

const ORIGIN = 'https://mail.example.com';

function context(overrides: Partial<AssistantProxyContext> = {}, upstream?: Response) {
  const accessToken = vi.fn().mockResolvedValue('assistant-token');
  const fetchImpl = vi
    .fn()
    .mockResolvedValue(
      upstream ??
        new Response('event: start\ndata: {}\n\n', { headers: { 'content-type': 'text/event-stream' } }),
    );
  const value: AssistantProxyContext = {
    sessions: { accessToken } as unknown as SessionStore,
    oidc: {} as OidcClient,
    assistantUrl: 'http://127.0.0.1:13003/',
    publicOrigin: ORIGIN,
    sessionId: 's1',
    fetch: fetchImpl as typeof fetch,
    ...overrides,
  };
  return { value, accessToken, fetchImpl };
}

const post = (headers: Record<string, string> = { origin: ORIGIN, 'x-requested-with': 'nexus' }) =>
  new Request(`${ORIGIN}/api/assistant/summarize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ messages: [] }),
  });

describe('proxyAssistant', () => {
  it('attaches the Nexus Home token of the session and streams the answer through', async () => {
    const { value, accessToken, fetchImpl } = context();
    const response = await proxyAssistant(post(), 'summarize', value);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).toContain('event: start');
    expect(accessToken).toHaveBeenCalledWith('s1', value.oidc);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:13003/v1/assistant/summarize');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer assistant-token');
    expect(init.body).toBe('{"messages":[]}');
  });

  it('passes rate limiting through with Retry-After', async () => {
    const limited = new Response('{}', {
      status: 429,
      headers: { 'content-type': 'application/problem+json', 'retry-after': '10' },
    });
    const response = await proxyAssistant(post(), 'ask', context({}, limited).value);
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('10');
  });

  it('answers 404 without an assistant, for unknown tasks and other methods', async () => {
    expect((await proxyAssistant(post(), 'summarize', context({ assistantUrl: null }).value)).status).toBe(
      404,
    );
    expect((await proxyAssistant(post(), 'forward', context().value)).status).toBe(404);
    const get = new Request(`${ORIGIN}/api/assistant/summarize`);
    expect((await proxyAssistant(get, 'summarize', context().value)).status).toBe(404);
  });

  it('refuses cross-site requests and requests without a session', async () => {
    expect(
      (await proxyAssistant(post({ origin: 'https://evil.example' }), 'summarize', context().value)).status,
    ).toBe(403);
    expect((await proxyAssistant(post(), 'summarize', context({ sessionId: undefined }).value)).status).toBe(
      401,
    );
  });

  it('asks to sign in again when the session expired and rethrows other failures', async () => {
    const expired = context();
    expired.accessToken.mockRejectedValue(new SessionExpiredError());
    expect((await proxyAssistant(post(), 'summarize', expired.value)).status).toBe(401);
    const broken = context();
    broken.accessToken.mockRejectedValue(new Error('valkey down'));
    await expect(proxyAssistant(post(), 'summarize', broken.value)).rejects.toThrow('valkey down');
  });

  it('reports a refused session token as a gateway problem', async () => {
    const response = await proxyAssistant(
      post(),
      'summarize',
      context({}, new Response(null, { status: 401 })).value,
    );
    expect(response.status).toBe(502);
  });

  it('uses the platform fetch by default', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('ok'));
    try {
      const { value } = context();
      delete value.fetch;
      expect((await proxyAssistant(post(), 'summarize', value)).status).toBe(200);
    } finally {
      globalThis.fetch = original;
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
