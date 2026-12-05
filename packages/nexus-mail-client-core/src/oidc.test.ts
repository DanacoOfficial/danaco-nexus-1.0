// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/oidc.test.ts
// Responsibility:   Implements oidc.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { base64Url, type CryptoSource, OidcClient, OidcError } from './oidc.js';

const settings = {
  issuer: 'https://home.example',
  clientId: 'nexus-mail-desktop',
  redirectUri: 'pl.danaco-core.nexus-mail://callback',
  scopes: ['openid', 'nexus.mail'],
  deviceName: 'Laptop Anny',
};

const discovery = {
  issuer: 'https://home.example/',
  authorization_endpoint: 'https://home.example/oauth/authorize',
  token_endpoint: 'https://home.example/oauth/token',
  revocation_endpoint: 'https://home.example/oauth/revoke',
};

const crypto: CryptoSource = {
  randomBytes: (length) => new Uint8Array(length).fill(7),
  sha256: (data) => Promise.resolve(Uint8Array.from(data.slice(0, 4))),
};

function client(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(init ? { url, init } : { url });
    return Promise.resolve(handler(url, init));
  }) as unknown as typeof fetch;
  return { oidc: new OidcClient(settings, fetchImpl, crypto, () => 1_000_000), calls };
}

const provider = (url: string) =>
  url.endsWith('/openid-configuration') ? Response.json(discovery) : new Response('{}', { status: 404 });

describe('base64Url', () => {
  it('uses the URL alphabet without padding', () => {
    expect(base64Url(Uint8Array.from([251, 255, 254]))).toBe('-__-');
    expect(base64Url(Uint8Array.from([1]))).toBe('AQ');
  });
});

describe('OidcClient.discover', () => {
  it('reads the provider document once and checks the issuer', async () => {
    const { oidc, calls } = client(provider);
    await oidc.discover();
    await oidc.discover();
    expect(calls).toHaveLength(1);
  });

  it('rejects another issuer, an incomplete document and a failing provider', async () => {
    const other = client(() => Response.json({ ...discovery, issuer: 'https://evil.example' }));
    await expect(other.oidc.discover()).rejects.toMatchObject({ reason: 'discovery' });
    const incomplete = client(() => Response.json({ issuer: 'https://home.example' }));
    await expect(incomplete.oidc.discover()).rejects.toBeInstanceOf(OidcError);
    const failing = client(() => new Response('', { status: 503 }));
    await expect(failing.oidc.discover()).rejects.toThrow('HTTP 503');
    const offline = new OidcClient(settings, () => Promise.reject(new Error('offline')), crypto);
    await expect(offline.discover()).rejects.toThrow('offline');
    const strange = new OidcClient(settings, () => Promise.reject('boom'), crypto);
    await expect(strange.discover()).rejects.toThrow('boom');
  });
});

describe('OidcClient.start', () => {
  it('builds a PKCE request with state and nonce', async () => {
    const { oidc } = client(provider);
    const { url, pending } = await oidc.start();
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://home.example/oauth/authorize');
    expect(parsed.searchParams.get('response_type')).toBe('code');
    expect(parsed.searchParams.get('client_id')).toBe('nexus-mail-desktop');
    expect(parsed.searchParams.get('redirect_uri')).toBe(settings.redirectUri);
    expect(parsed.searchParams.get('scope')).toBe('openid nexus.mail');
    expect(parsed.searchParams.get('code_challenge_method')).toBe('S256');
    // The stub hash is the first four bytes of the text of the verifier, which is the base64url of 48 bytes of 7.
    const verifier = base64Url(new Uint8Array(48).fill(7));
    expect(parsed.searchParams.get('code_challenge')).toBe(
      base64Url(new TextEncoder().encode(verifier).slice(0, 4)),
    );
    expect(parsed.searchParams.get('state')).toBe(pending.state);
    expect(parsed.searchParams.get('nonce')).toBeTruthy();
    expect(parsed.searchParams.get('device_name')).toBe('Laptop Anny');
  });

  it('omits the device name when there is none', async () => {
    const fetchImpl = (() => Promise.resolve(Response.json(discovery))) as unknown as typeof fetch;
    const { deviceName: _unused, ...withoutName } = settings;
    const oidc = new OidcClient(withoutName, fetchImpl, crypto);
    expect(new URL((await oidc.start()).url).searchParams.has('device_name')).toBe(false);
  });
});

describe('OidcClient.complete', () => {
  const pending = { state: 'st', codeVerifier: 'verifier' };

  it('exchanges the code with the verifier', async () => {
    const { oidc, calls } = client((url) =>
      url.endsWith('/token')
        ? Response.json({ access_token: 'a', refresh_token: 'r', expires_in: 600 })
        : provider(url),
    );
    const tokens = await oidc.complete(pending, 'pl.danaco-core.nexus-mail://callback?code=c1&state=st');
    expect(tokens).toEqual({ accessToken: 'a', refreshToken: 'r', expiresAt: 1_000_000 + 600_000 });
    const body = new URLSearchParams(String(calls.find((call) => call.url.endsWith('/token'))?.init?.body));
    expect(body.get('code')).toBe('c1');
    expect(body.get('code_verifier')).toBe('verifier');
    expect(body.get('grant_type')).toBe('authorization_code');
  });

  it('refuses a foreign state, a denial, a missing code and a bad address', async () => {
    const { oidc } = client(provider);
    await expect(oidc.complete(pending, 'x://cb?code=c&state=other')).rejects.toMatchObject({
      reason: 'state',
    });
    await expect(oidc.complete(pending, 'x://cb?error=access_denied&state=st')).rejects.toMatchObject({
      reason: 'denied',
    });
    await expect(oidc.complete(pending, 'x://cb?state=st')).rejects.toMatchObject({ reason: 'exchange' });
    await expect(oidc.complete(pending, 'not a url')).rejects.toMatchObject({ reason: 'state' });
  });

  it('reports a refused exchange and a response without token', async () => {
    const refused = client((url) =>
      url.endsWith('/token') ? new Response('', { status: 400 }) : provider(url),
    );
    await expect(refused.oidc.complete(pending, 'x://cb?code=c&state=st')).rejects.toThrow('HTTP 400');
    const empty = client((url) => (url.endsWith('/token') ? Response.json({}) : provider(url)));
    await expect(empty.oidc.complete(pending, 'x://cb?code=c&state=st')).rejects.toThrow('no access token');
  });
});

describe('OidcClient.refresh and revoke', () => {
  it('renews with the refresh token and defaults the lifetime to five minutes', async () => {
    const { oidc, calls } = client((url) =>
      url.endsWith('/token') ? Response.json({ access_token: 'new' }) : provider(url),
    );
    expect(await oidc.refresh('old')).toEqual({ accessToken: 'new', expiresAt: 1_000_000 + 300_000 });
    const body = new URLSearchParams(String(calls.at(-1)?.init?.body));
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(body.get('refresh_token')).toBe('old');
  });

  it('revokes the refresh token when the provider offers revocation', async () => {
    const { oidc, calls } = client((url) =>
      url.endsWith('/revoke') ? new Response(null, { status: 200 }) : provider(url),
    );
    await oidc.revoke('r1');
    expect(calls.at(-1)?.url).toBe('https://home.example/oauth/revoke');
    expect(new URLSearchParams(String(calls.at(-1)?.init?.body)).get('token')).toBe('r1');
  });

  it('does nothing when the provider has no revocation endpoint', async () => {
    const { revocation_endpoint: _omitted, ...withoutRevocation } = discovery;
    const { oidc, calls } = client(() => Response.json(withoutRevocation));
    await oidc.revoke('r1');
    expect(calls).toHaveLength(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
