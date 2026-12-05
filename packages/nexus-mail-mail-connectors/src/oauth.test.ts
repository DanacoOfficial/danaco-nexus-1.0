// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/oauth.test.ts
// Responsibility:   Implements oauth.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import {
  authorizationUrl,
  exchangeCode,
  googleProvider,
  microsoftProvider,
  OAuthGrantError,
  OAuthTokenSource,
  pkcePair,
  refreshTokens,
} from './oauth.js';
import type { OAuthCredentials } from './types.js';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const google = googleProvider('client-id', 'client-secret');
const microsoft = microsoftProvider('ms-id', undefined, 'common');

function idToken(claims: Record<string, unknown>): string {
  return `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
}

describe('authorization request', () => {
  it('uses PKCE, offline access and the state', () => {
    const { verifier, challenge } = pkcePair();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    const url = new URL(
      authorizationUrl(google, {
        redirectUri: 'https://mail.example/auth/external/callback',
        state: 'st',
        challenge,
        loginHint: 'ala@gmail.com',
      }),
    );
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('code_challenge')).toBe(challenge);
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('login_hint')).toBe('ala@gmail.com');
    expect(url.searchParams.get('scope')).toContain('gmail.modify');
  });

  it('asks Microsoft for Graph mail scopes and a refresh token', () => {
    const url = new URL(
      authorizationUrl(microsoft, { redirectUri: 'https://m/cb', state: 's', challenge: 'c' }),
    );
    expect(url.pathname).toBe('/common/oauth2/v2.0/authorize');
    const scope = url.searchParams.get('scope') ?? '';
    expect(scope).toContain('offline_access');
    expect(scope).toContain('Mail.ReadWrite');
    expect(scope).toContain('Mail.Send');
  });
});

describe('token endpoint', () => {
  it('exchanges the code with the verifier and reads the address from the ID token', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = new URLSearchParams(String(init?.body));
      expect(body.get('grant_type')).toBe('authorization_code');
      expect(body.get('code_verifier')).toBe('ver');
      expect(body.get('client_secret')).toBe('client-secret');
      return json({
        access_token: 'at',
        refresh_token: 'rt',
        expires_in: 3600,
        scope: 'a b',
        id_token: idToken({ email: 'Ala@Gmail.com' }),
      });
    });
    const tokens = await exchangeCode(
      google,
      { code: 'c', redirectUri: 'https://m/cb', verifier: 'ver' },
      fetchImpl,
      () => 1_000,
    );
    expect(tokens).toEqual({
      accessToken: 'at',
      refreshToken: 'rt',
      expiresAt: 3_601_000,
      scope: 'a b',
      email: 'ala@gmail.com',
    });
  });

  it('reports a refused grant and an unreachable provider differently', async () => {
    await expect(
      refreshTokens(google, 'rt', async () => json({ error: 'invalid_grant' }, 400)),
    ).rejects.toBeInstanceOf(OAuthGrantError);
    await expect(refreshTokens(google, 'rt', async () => json({}, 503))).rejects.toMatchObject({
      code: 'unreachable',
    });
    await expect(
      refreshTokens(google, 'rt', async () => {
        throw new Error('network');
      }),
    ).rejects.toMatchObject({ code: 'unreachable' });
    await expect(refreshTokens(google, 'rt', async () => json({ nothing: true }))).rejects.toMatchObject({
      code: 'protocol',
    });
  });

  it('ignores an ID token it cannot read', async () => {
    const tokens = await refreshTokens(
      google,
      'rt',
      async () => json({ access_token: 'at', id_token: 'broken' }),
      () => 0,
    );
    expect(tokens.email).toBeUndefined();
    expect(tokens.expiresAt).toBe(3_600_000);
  });
});

describe('OAuthTokenSource', () => {
  const credentials = (overrides: Partial<OAuthCredentials> = {}): OAuthCredentials => ({
    kind: 'oauth',
    provider: 'google',
    refreshToken: 'rt-1',
    scope: 's',
    ...overrides,
  });

  it('returns a token that is still valid without calling the provider', async () => {
    const fetchImpl = vi.fn();
    const source = new OAuthTokenSource(
      google,
      credentials({ accessToken: 'cached', expiresAt: 10 * 60 * 1000 + 1 }),
      async () => undefined,
      fetchImpl,
      () => 0,
    );
    expect(await source.accessToken()).toBe('cached');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('refreshes five minutes before expiry, stores the rotated refresh token and shares one request', async () => {
    const saved: OAuthCredentials[] = [];
    const fetchImpl = vi.fn(async () =>
      json({ access_token: 'new', refresh_token: 'rt-2', expires_in: 3600 }),
    );
    const source = new OAuthTokenSource(
      google,
      credentials({ accessToken: 'old', expiresAt: 4 * 60 * 1000 }),
      async (updated) => {
        saved.push(updated as OAuthCredentials);
      },
      fetchImpl,
      () => 0,
    );
    const [first, second] = await Promise.all([source.accessToken(), source.accessToken()]);
    expect([first, second]).toEqual(['new', 'new']);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(saved[0]).toMatchObject({ refreshToken: 'rt-2', accessToken: 'new' });
  });

  it('keeps the old refresh token when the provider sends none', async () => {
    const saved: OAuthCredentials[] = [];
    const source = new OAuthTokenSource(
      microsoft,
      credentials({ provider: 'microsoft' }),
      async (updated) => {
        saved.push(updated as OAuthCredentials);
      },
      async () => json({ access_token: 'at' }),
      () => 0,
    );
    await source.accessToken();
    expect(saved[0]?.refreshToken).toBe('rt-1');
  });

  it('turns a refused grant into an authentication failure', async () => {
    const source = new OAuthTokenSource(
      google,
      credentials(),
      async () => undefined,
      async () => json({ error: 'invalid_grant' }, 400),
      () => 0,
    );
    await expect(source.accessToken()).rejects.toMatchObject({ code: 'auth' });
    await expect(source.accessToken()).rejects.toMatchObject({ code: 'auth' });
  });

  it('passes other failures through', async () => {
    const source = new OAuthTokenSource(
      google,
      credentials(),
      async () => undefined,
      async () => json({}, 500),
      () => 0,
    );
    await expect(source.accessToken()).rejects.toMatchObject({ code: 'unreachable' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
