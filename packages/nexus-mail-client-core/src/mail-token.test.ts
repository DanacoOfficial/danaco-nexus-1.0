// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/mail-token.test.ts
// Responsibility:   Implements mail-token.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { MailTokens, NoMailboxError } from './mail-token.js';

const URL = 'https://mail.example.com/v1/me/mail-token';
const NOW = 1_000_000;

function control(...answers: Response[]) {
  const calls: { url: string; authorization: string | null; method: string }[] = [];
  const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      authorization: new Headers(init?.headers).get('authorization'),
      method: init?.method ?? 'GET',
    });
    return Promise.resolve(answers.shift() ?? new Response(null, { status: 500 }));
  });
  return { calls, fetchImpl: fetchImpl as typeof fetch };
}

const granted = (token: string, expires = 300) => Response.json({ access_token: token, expires_in: expires });

describe('MailTokens', () => {
  it('exchanges the Home token and keeps the mail token until shortly before it expires', async () => {
    let now = NOW;
    const home = vi.fn((force: boolean) => Promise.resolve(force ? 'home-2' : 'home-1'));
    const { calls, fetchImpl } = control(granted('m1'), granted('m2'));
    const tokens = new MailTokens(URL, home, fetchImpl, () => now);
    expect(await tokens.token()).toBe('m1');
    expect(await tokens.token()).toBe('m1');
    expect(calls).toEqual([{ url: URL, authorization: 'Bearer home-1', method: 'POST' }]);
    now += 300_000 - 30_000 + 1;
    expect(await tokens.token()).toBe('m2');
    expect(home).toHaveBeenLastCalledWith(false);
  });

  it('renews the Home token once when the control plane refuses it', async () => {
    const home = vi.fn((force: boolean) => Promise.resolve(force ? 'fresh' : 'stale'));
    const { calls, fetchImpl } = control(new Response(null, { status: 401 }), granted('m'));
    const tokens = new MailTokens(URL, home, fetchImpl, () => NOW);
    expect(await tokens.token()).toBe('m');
    expect(calls.map((call) => call.authorization)).toEqual(['Bearer stale', 'Bearer fresh']);
    const refused = control(new Response(null, { status: 401 }), new Response(null, { status: 401 }));
    expect(await new MailTokens(URL, home, refused.fetchImpl, () => NOW).token(true)).toBeNull();
  });

  it('forces a new exchange, forgets the cached token and reports signed-out sessions', async () => {
    const { fetchImpl } = control(granted('m1'), granted('m2'), granted('m3'));
    const tokens = new MailTokens(
      URL,
      () => Promise.resolve('home'),
      fetchImpl,
      () => NOW,
    );
    expect(await tokens.token()).toBe('m1');
    expect(await tokens.token(true)).toBe('m2');
    tokens.forget();
    expect(await tokens.token()).toBe('m3');
    expect(await new MailTokens(URL, () => Promise.resolve(null), fetchImpl).token()).toBeNull();
  });

  it('reports a missing mailbox, refusals and malformed answers', async () => {
    const home = () => Promise.resolve('home');
    const none = control(new Response(null, { status: 409 }));
    await expect(new MailTokens(URL, home, none.fetchImpl).token()).rejects.toBeInstanceOf(NoMailboxError);
    const failed = control(new Response(null, { status: 502 }));
    await expect(new MailTokens(URL, home, failed.fetchImpl).token()).rejects.toThrow('HTTP 502');
    const malformed = control(Response.json({}));
    await expect(new MailTokens(URL, home, malformed.fetchImpl).token()).rejects.toThrow('no token');
    const noLifetime = control(Response.json({ access_token: 'x' }));
    expect(await new MailTokens(URL, home, noLifetime.fetchImpl, () => NOW).token()).toBe('x');
    expect(new NoMailboxError().name).toBe('NoMailboxError');
  });

  it('reports an unreachable control plane as a network failure, so the app opens offline', async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new TypeError('Network request failed'))) as typeof fetch;
    const tokens = new MailTokens(URL, () => Promise.resolve('home'), fetchImpl);
    await expect(tokens.token()).rejects.toBeInstanceOf(JmapNetworkError);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
