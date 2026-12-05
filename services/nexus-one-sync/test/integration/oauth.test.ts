// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/integration/oauth.test.ts
// Responsibility:   Implements oauth.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { eq } from 'drizzle-orm';
import { decodeJwt } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../../src/database/db';
import { devices } from '../../src/database/schema';
import { TokensService } from '../../src/tokens/tokens.service';
import { createAccount, startApp, type TestApp } from '../support/app';
import { FakeHome, HOME_APP_KEY } from '../support/home';
import { homeSignIn, postToken } from '../support/home-session';

let t: TestApp;
let home: FakeHome;
const SYNC_SCOPE = 'https://www.googleapis.com/auth/chromesync';
const META = { ip: '10.0.0.1', userAgent: 'NexusOne/154' };

beforeAll(async () => {
  home = await new FakeHome().start();
  t = await startApp({ DANACO_NEXUS_1_HOME_ISSUER: home.issuer, DANACO_NEXUS_1_HOME_APP_KEY: HOME_APP_KEY });
});
afterAll(async () => {
  await t.close();
  await home.stop();
});

const refresh = (refreshToken: string, scope?: string, clientId = 'nexus-browser') =>
  postToken(t, {
    grant_type: 'refresh_token',
    client_id: clientId,
    client_secret: '',
    refresh_token: refreshToken,
    ...(scope ? { scope } : {}),
  });

describe('browser session (Gaia facade, ADR-0019)', () => {
  it('issues no-store tokens and registers the browser as a device', async () => {
    const { tokens, accountId } = await homeSignIn(t, home, { deviceName: 'Workstation' });
    expect(tokens).toMatchObject({ token_type: 'Bearer', expires_in: 600 });
    expect(tokens.refresh_token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(decodeJwt(tokens.id_token)).toMatchObject({
      aud: 'nexus-browser',
      email_verified: true,
    });
    const rows = await t.app
      .get<Database>(DATABASE)
      .select()
      .from(devices)
      .where(eq(devices.accountId, accountId));
    expect(rows).toEqual([expect.objectContaining({ name: 'Workstation', platform: 'unknown' })]);
    // Without a device name the browser is simply "Nexus One".
    const unnamed = await homeSignIn(t, home);
    const [device] = await t.app
      .get<Database>(DATABASE)
      .select()
      .from(devices)
      .where(eq(devices.accountId, unnamed.accountId));
    expect(device!.name).toBe('Nexus One');
  });

  it('refreshes Gaia-style: sync scope → sync audience, userinfo scope → account audience, no rotation', async () => {
    const { refreshToken, accountId, email } = await homeSignIn(t, home);
    const sync = await refresh(refreshToken, SYNC_SCOPE);
    expect(sync.status).toBe(200);
    expect(sync.headers['cache-control']).toBe('no-store');
    expect(sync.json.refresh_token).toBeUndefined();
    expect(decodeJwt(sync.json.access_token)).toMatchObject({
      aud: 'sync',
      sub: accountId,
      scope: SYNC_SCOPE,
    });
    const profile = await refresh(
      refreshToken,
      'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile',
    );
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
      name: 'Ala',
      given_name: 'Ala',
      locale: 'en',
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

  it('defaults the refresh scope to openid', async () => {
    const { refreshToken } = await homeSignIn(t, home);
    const refreshed = await refresh(refreshToken);
    expect(refreshed.json.scope).toBe('openid');
    expect(decodeJwt(refreshed.json.access_token).aud).toBe('account');
  });

  it('revokes the browser session and accepts revocation of unknown tokens (RFC 7009)', async () => {
    const { refreshToken } = await homeSignIn(t, home);
    const form = (token: string) => ({
      payload: new URLSearchParams({ token }).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(
      (await t.app.inject({ method: 'POST', url: '/oauth2/revoke', ...form(refreshToken) }))
        .statusCode,
    ).toBe(200);
    expect((await refresh(refreshToken)).json).toEqual({
      error: 'invalid_grant',
      error_description: 'Token has been expired or revoked.',
    });
    expect(
      (await t.app.inject({ method: 'POST', url: '/oauth2/revoke', ...form('not-a-token') }))
        .statusCode,
    ).toBe(200);
  });

  it('refuses grants it does not offer, refresh tokens of other clients and bad access tokens', async () => {
    expect(
      (await postToken(t, { grant_type: 'password', client_id: 'nexus-browser' })).json.error,
    ).toBe('invalid_request');
    expect(
      (
        await postToken(t, {
          grant_type: 'authorization_code',
          client_id: 'nexus-browser',
          code: 'x',
          code_verifier: 'x'.repeat(43),
          redirect_uri: 'https://account.nexus.test/browser-signin/complete',
        })
      ).json.error,
    ).toBe('invalid_request');
    const account = await createAccount(t);
    const { refreshToken } = await t.app
      .get(TokensService)
      .createSession(account.id, 'other-client', ['ext'], META);
    expect((await refresh(refreshToken)).json.error_description).toBe(
      'Token was issued to another client',
    );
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

  it('has no sign-in of its own: the authorize page and the portal landing page are gone', async () => {
    expect(
      (await t.app.inject({ method: 'GET', url: '/oauth2/authorize?client_id=nexus-browser' }))
        .statusCode,
    ).toBe(404);
    expect(
      (await t.app.inject({ method: 'GET', url: '/browser-signin/complete' })).statusCode,
    ).toBe(404);
    expect((await t.app.inject({ method: 'POST', url: '/v1/auth/login' })).statusCode).toBe(404);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
