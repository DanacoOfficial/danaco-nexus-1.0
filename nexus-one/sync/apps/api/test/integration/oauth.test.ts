import { createHash, randomBytes } from 'node:crypto';
import { decodeJwt } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AUTHORIZATION_CODE_TTL_MS } from '../../src/oauth/oauth.service';
import { ORIGIN, PortalClient, startApp, uniqueEmail, type TestApp } from '../support/app';

let t: TestApp;
const PASSWORD = 'correct horse battery staple';
const REDIRECT = `${ORIGIN}/browser-signin/complete`;
const SYNC_SCOPE = 'https://www.googleapis.com/auth/chromesync';

beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.close();
});

function pkce() {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}

function authorizeUrl(challenge: string, overrides: Record<string, string> = {}) {
  const params = new URLSearchParams({
    client_id: 'nexus-browser',
    redirect_uri: REDIRECT,
    response_type: 'code',
    scope: `openid email profile ${SYNC_SCOPE}`,
    state: 'state-1234567890',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    device_name: 'Workstation',
    platform: 'linux',
    ...overrides,
  });
  return `/oauth2/authorize?${params}`;
}

async function portalSession() {
  const email = uniqueEmail('browser');
  const client = new PortalClient(t.app);
  await client.request('POST', '/v1/auth/register', {
    email,
    password: PASSWORD,
    displayName: 'Browser User',
    locale: 'en',
  });
  await client.request('POST', '/v1/auth/verify-email', { token: t.mailbox.token(email) });
  const login = await client.request('POST', '/v1/auth/login', { email, password: PASSWORD });
  return { client, email, accountId: login.json.accountId as string };
}

const form = (values: Record<string, string>) => ({
  body: new URLSearchParams(values).toString(),
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
});

async function token(values: Record<string, string>) {
  const { body, headers } = form(values);
  const res = await t.app.inject({
    method: 'POST',
    url: '/oauth2/v4/token',
    payload: body,
    headers,
    remoteAddress: '10.9.9.9',
  });
  return { status: res.statusCode, json: res.json(), headers: res.headers };
}

async function browserSignIn() {
  const session = await portalSession();
  const { verifier, challenge } = pkce();
  const authorize = await session.client.request('GET', authorizeUrl(challenge));
  const location = new URL(String(authorize.headers.location));
  const exchanged = await token({
    grant_type: 'authorization_code',
    client_id: 'nexus-browser',
    code: location.searchParams.get('code')!,
    code_verifier: verifier,
    redirect_uri: REDIRECT,
  });
  return { ...session, tokens: exchanged.json };
}

describe('browser authorization (ADR-0019)', () => {
  it('redirects to the portal when there is no session and back with a code afterwards', async () => {
    const { verifier, challenge } = pkce();
    const anonymous = new PortalClient(t.app);
    const first = await anonymous.request('GET', authorizeUrl(challenge));
    expect(first.status).toBe(302);
    const portal = new URL(String(first.headers.location));
    expect(portal.origin + portal.pathname).toBe(`${ORIGIN}/signin`);
    const next = portal.searchParams.get('next')!;
    expect(next.startsWith('/oauth2/authorize?')).toBe(true);

    const { client } = await portalSession();
    const second = await client.request('GET', next);
    const location = new URL(String(second.headers.location));
    expect(location.origin + location.pathname).toBe(REDIRECT);
    expect(location.searchParams.get('state')).toBe('state-1234567890');
    const code = location.searchParams.get('code')!;
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const exchanged = await token({
      grant_type: 'authorization_code',
      client_id: 'nexus-browser',
      code,
      code_verifier: verifier,
      redirect_uri: REDIRECT,
    });
    expect(exchanged.status).toBe(200);
    expect(exchanged.headers['cache-control']).toBe('no-store');
    expect(exchanged.json).toMatchObject({ token_type: 'Bearer', expires_in: 600 });
    expect(exchanged.json.refresh_token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(decodeJwt(exchanged.json.id_token)).toMatchObject({
      aud: 'nexus-browser',
      email_verified: true,
    });
    const again = await token({
      grant_type: 'authorization_code',
      client_id: 'nexus-browser',
      code,
      code_verifier: verifier,
      redirect_uri: REDIRECT,
    });
    expect(again).toMatchObject({ status: 400, json: { error: 'invalid_grant' } });
  });

  it('registers the browser as a device', async () => {
    const { client } = await browserSignIn();
    const devices = await client.request('GET', '/v1/me/devices');
    expect(devices.json.items).toEqual([
      expect.objectContaining({ name: 'Workstation', platform: 'linux' }),
    ]);
  });

  it('refreshes Gaia-style: sync scope → sync audience, userinfo scope → account audience, no rotation', async () => {
    const { tokens, accountId, email } = await browserSignIn();
    const sync = await token({
      grant_type: 'refresh_token',
      client_id: 'nexus-browser',
      client_secret: '',
      refresh_token: tokens.refresh_token,
      scope: SYNC_SCOPE,
    });
    expect(sync.status).toBe(200);
    expect(sync.json.refresh_token).toBeUndefined();
    expect(decodeJwt(sync.json.access_token)).toMatchObject({
      aud: 'sync',
      sub: accountId,
      scope: SYNC_SCOPE,
    });
    const profile = await token({
      grant_type: 'refresh_token',
      client_id: 'nexus-browser',
      refresh_token: tokens.refresh_token,
      scope:
        'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile',
    });
    expect(decodeJwt(profile.json.access_token).aud).toBe('account');
    const info = await t.app.inject({
      method: 'GET',
      url: '/oauth2/v1/userinfo',
      headers: { authorization: `Bearer ${profile.json.access_token}` },
    });
    expect(info.json()).toEqual({
      id: accountId,
      sub: accountId,
      email,
      verified_email: true,
      name: 'Browser User',
      given_name: 'Browser',
      locale: 'en',
      picture: `${ORIGIN}/v1/avatars/${accountId}`,
      // Never a hosted domain: Chromium would register the account at Google's DM server.
      hd: 'NO_HOSTED_DOMAIN',
    });
    const capabilities = await t.app.inject({
      method: 'POST',
      url: '/v1/accountcapabilities:batchGet',
      headers: {
        authorization: `Bearer ${profile.json.access_token}`,
        'content-type': 'application/x-www-form-urlencoded',
        'x-http-method-override': 'GET',
      },
      payload: 'names=accountcapabilities%2Fhaytqlldmfya&names=accountcapabilities%2Fguydolldmfya',
    });
    expect(capabilities.statusCode).toBe(200);
    expect(capabilities.json()).toEqual({
      accountCapabilities: [
        { name: 'accountcapabilities/haytqlldmfya', booleanValue: true },
        { name: 'accountcapabilities/guydolldmfya', booleanValue: false },
      ],
    });
    expect(
      (await t.app.inject({ method: 'POST', url: '/v1/accountcapabilities:batchGet' })).statusCode,
    ).toBe(401);
    // Chromium's GaiaOAuthClient sends the token to user info as "OAuth <token>".
    const chromium = await t.app.inject({
      method: 'GET',
      url: '/oauth2/v1/userinfo',
      headers: { authorization: `OAuth ${profile.json.access_token}` },
    });
    expect(chromium.statusCode).toBe(200);
    expect(chromium.json().email).toBe(email);
    const tokeninfo = await t.app.inject({
      method: 'GET',
      url: `/oauth2/v2/tokeninfo?access_token=${profile.json.access_token}`,
    });
    expect(tokeninfo.json()).toMatchObject({
      user_id: accountId,
      email,
      issued_to: 'nexus-browser',
    });
    const byHeader = await t.app.inject({
      method: 'GET',
      url: '/oauth2/v2/tokeninfo',
      headers: { authorization: `Bearer ${profile.json.access_token}` },
    });
    expect(byHeader.statusCode).toBe(200);
  });

  it('revokes the browser session', async () => {
    const { tokens } = await browserSignIn();
    const { body, headers } = form({ token: tokens.refresh_token });
    expect(
      (await t.app.inject({ method: 'POST', url: '/oauth2/revoke', payload: body, headers }))
        .statusCode,
    ).toBe(200);
    expect(
      (
        await token({
          grant_type: 'refresh_token',
          client_id: 'nexus-browser',
          refresh_token: tokens.refresh_token,
        })
      ).json,
    ).toEqual({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' });
  });

  it('rejects bad clients, redirects, PKCE and expired codes', async () => {
    const { client } = await portalSession();
    const { verifier, challenge } = pkce();
    expect(
      (await client.request('GET', authorizeUrl(challenge, { client_id: 'evil' }))).json,
    ).toEqual({ error: 'invalid_client', error_description: 'Unknown client' });
    expect(
      (
        await client.request(
          'GET',
          authorizeUrl(challenge, { redirect_uri: 'https://evil.test/cb' }),
        )
      ).json.error,
    ).toBe('invalid_request');
    expect(
      (await client.request('GET', authorizeUrl(challenge, { code_challenge_method: 'plain' })))
        .json.error,
    ).toBe('invalid_request');
    expect(
      (await client.request('GET', authorizeUrl(challenge, { response_type: 'token' }))).json.error,
    ).toBe('invalid_request');

    const code = new URL(
      String((await client.request('GET', authorizeUrl(challenge))).headers.location),
    ).searchParams.get('code')!;
    expect(
      (
        await token({
          grant_type: 'authorization_code',
          client_id: 'nexus-browser',
          code,
          code_verifier: pkce().verifier,
          redirect_uri: REDIRECT,
        })
      ).json.error_description,
    ).toBe('PKCE verification failed');
    const code2 = new URL(
      String((await client.request('GET', authorizeUrl(challenge))).headers.location),
    ).searchParams.get('code')!;
    expect(
      (
        await token({
          grant_type: 'authorization_code',
          client_id: 'other',
          code: code2,
          code_verifier: verifier,
          redirect_uri: REDIRECT,
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await token({
          grant_type: 'authorization_code',
          client_id: 'nexus-browser',
          code: code2,
          code_verifier: verifier,
          redirect_uri: `${ORIGIN}/other`,
        })
      ).json.error,
    ).toBe('invalid_grant');
    const code3 = new URL(
      String((await client.request('GET', authorizeUrl(challenge))).headers.location),
    ).searchParams.get('code')!;
    t.clock.advance(AUTHORIZATION_CODE_TTL_MS + 1000);
    expect(
      (
        await token({
          grant_type: 'authorization_code',
          client_id: 'nexus-browser',
          code: code3,
          code_verifier: verifier,
          redirect_uri: REDIRECT,
        })
      ).json.error,
    ).toBe('invalid_grant');
    expect((await token({ grant_type: 'password', client_id: 'nexus-browser' })).json.error).toBe(
      'invalid_request',
    );
  });

  it('refuses refresh tokens of the portal client and bad tokens at userinfo', async () => {
    const { client } = await portalSession();
    const portalRefresh = client.cookies.get('__Host-nx_rt')!;
    expect(
      (
        await token({
          grant_type: 'refresh_token',
          client_id: 'nexus-browser',
          refresh_token: portalRefresh,
        })
      ).json.error_description,
    ).toBe('Token was issued to another client');
    expect((await t.app.inject({ method: 'GET', url: '/oauth2/v1/userinfo' })).json()).toEqual({
      error: 'invalid_token',
      error_description: 'Missing bearer token',
    });
    expect(
      (
        await t.app.inject({
          method: 'GET',
          url: '/oauth2/v1/userinfo',
          headers: { authorization: 'Bearer nope' },
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (await t.app.inject({ method: 'GET', url: '/oauth2/v2/tokeninfo?access_token=nope' })).json()
        .error,
    ).toBe('invalid_token');
    expect((await t.app.inject({ method: 'GET', url: '/oauth2/v2/tokeninfo' })).json().error).toBe(
      'invalid_request',
    );
  });

  it('serves the redirect landing page with a restrictive CSP', async () => {
    const res = await t.app.inject({
      method: 'GET',
      url: '/browser-signin/complete?code=x&state=y',
    });
    expect(res.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(res.headers['content-security-policy']).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
    expect(res.body).toContain('Signed in to Nexus One');
  });
});

describe('browser authorization defaults', () => {
  it('names the device "Nexus One" without device details and defaults the refresh scope to openid', async () => {
    const session = await portalSession();
    const { verifier, challenge } = pkce();
    const url = new URL(authorizeUrl(challenge), ORIGIN);
    url.searchParams.delete('device_name');
    url.searchParams.delete('platform');
    const authorize = await session.client.request('GET', url.pathname + url.search);
    const code = new URL(String(authorize.headers.location)).searchParams.get('code')!;
    const exchanged = await token({
      grant_type: 'authorization_code',
      client_id: 'nexus-browser',
      code,
      code_verifier: verifier,
      redirect_uri: REDIRECT,
    });
    expect(exchanged.status).toBe(200);
    const devices = await session.client.request('GET', '/v1/me/devices');
    expect(devices.json.items).toEqual([
      expect.objectContaining({ name: 'Nexus One', platform: 'unknown' }),
    ]);
    const refreshed = await token({
      grant_type: 'refresh_token',
      client_id: 'nexus-browser',
      refresh_token: exchanged.json.refresh_token,
    });
    expect(refreshed.json.scope).toBe('openid');
    expect(decodeJwt(refreshed.json.access_token).aud).toBe('account');
  });

  it('accepts revocation of unknown tokens (RFC 7009) and SSO discovery of malformed addresses', async () => {
    const { body, headers } = form({ token: 'not-a-token' });
    const revoked = await t.app.inject({
      method: 'POST',
      url: '/oauth2/revoke',
      payload: body,
      headers,
    });
    expect(revoked.statusCode).toBe(200);
    expect(
      (await new PortalClient(t.app).request('GET', '/v1/auth/sso/discover?email=no-at-sign')).json,
    ).toEqual({ sso: false });
  });
});
