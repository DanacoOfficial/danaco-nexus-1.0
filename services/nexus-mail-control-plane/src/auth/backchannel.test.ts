// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/auth/backchannel.test.ts
// Responsibility:   Implements backchannel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createLocalJWKSet, exportJWK, generateKeyPair, type JWK, SignJWT } from 'jose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { homeLogoutVerifier } from '../home.js';
import {
  createHarness,
  type Harness,
  HOME_ISSUER,
  logoutToken,
  testConfig,
  userToken,
} from '../test-support/harness.js';

const EVENT = 'http://schemas.openid.net/event/backchannel-logout';

async function setup() {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  const verify = homeLogoutVerifier(testConfig(), createLocalJWKSet({ keys: [jwk] }));
  const sign = (
    claims: Record<string, unknown> = {},
    options: { typ?: string; audience?: string; issuer?: string; issuedAt?: number } = {},
  ) =>
    new SignJWT({ events: { [EVENT]: {} }, sub: 'konto-1', jti: 'jti-1', ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1', typ: options.typ ?? 'logout+jwt' })
      .setIssuer(options.issuer ?? HOME_ISSUER)
      .setAudience(options.audience ?? 'nexus-mail-web')
      .setIssuedAt(options.issuedAt ?? Math.floor(Date.now() / 1000))
      .sign(privateKey);
  return { verify, sign };
}

describe('Nexus Home logout tokens', () => {
  it('accepts a token for an account and one for a single session', async () => {
    const { verify, sign } = await setup();
    const issuedAt = Math.floor(Date.now() / 1000) - 10;
    expect(await verify(await sign({}, { issuedAt }))).toEqual({
      jti: 'jti-1',
      subject: 'konto-1',
      sessionId: null,
      issuedAt: new Date(issuedAt * 1000),
    });
    expect(await verify(await sign({ sub: undefined, sid: 'session-1', jti: 'jti-2' }))).toMatchObject({
      jti: 'jti-2',
      subject: null,
      sessionId: 'session-1',
    });
    expect(await verify(await sign({ sid: 'session-2', jti: 'jti-3' }))).toMatchObject({
      subject: 'konto-1',
      sessionId: 'session-2',
    });
  });

  it('refuses tokens that break the profile of Back-Channel Logout 1.0', async () => {
    const { verify, sign } = await setup();
    expect(await verify(await sign({}, { typ: 'at+jwt' }))).toBeNull();
    expect(await verify(await sign({}, { audience: 'nexus-one-desktop' }))).toBeNull();
    expect(await verify(await sign({}, { issuer: 'https://evil.example' }))).toBeNull();
    expect(await verify(await sign({ events: { other: {} } }))).toBeNull();
    expect(await verify(await sign({ events: 'x' }))).toBeNull();
    expect(await verify(await sign({ nonce: 'n' }))).toBeNull();
    expect(await verify(await sign({ sub: undefined }))).toBeNull();
    expect(await verify(await sign({ jti: undefined }))).toBeNull();
    expect(await verify(await sign({}, { issuedAt: Math.floor(Date.now() / 1000) - 3 * 3600 }))).toBeNull();
    expect(await verify('a.b.c')).toBeNull();
  });
});

let h: Harness;
const api = () => request(h.app.getHttpServer());
const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
  await api()
    .post('/v1/mailboxes')
    .set(h.auth)
    .send({ localPart: 'ewa', domain: 'example.com', ownerSubject: 'konto-ewa' })
    .expect(201);
});
afterEach(async () => {
  await h.app.close();
});

const logout = (token: string) =>
  api().post('/v1/auth/backchannel-logout').type('form').send({ logout_token: token });

describe('back-channel logout endpoint', () => {
  it('accepts a valid token without any bearer credential and answers an empty object', async () => {
    const response = await logout(logoutToken('konto-ewa', 'j1', h.now.value)).expect(200);
    expect(response.body).toEqual({});
  });

  it('answers 400 for a token that does not verify and for a missing one', async () => {
    const rejected = await logout('garbage-token-that-is-long-enough').expect(400);
    expect(rejected.body.type).toContain('invalid-logout-token');
    await api().post('/v1/auth/backchannel-logout').type('form').send({}).expect(400);
  });

  it('stops accepting mail tokens issued before the logout, but not the ones issued after it', async () => {
    const before = (await api().post('/v1/me/mail-token').set(as('konto-ewa')).expect(200)).body
      .access_token as string;
    const userinfo = (token: string) =>
      api()
        .get('/mail-tokens/userinfo')
        .set({ authorization: `Bearer ${token}` });
    await userinfo(before).expect(200);

    h.now.value = new Date(h.now.value.getTime() + 60_000);
    await logout(logoutToken('konto-ewa', 'j2', h.now.value)).expect(200);
    await userinfo(before).expect(401);

    h.now.value = new Date(h.now.value.getTime() + 60_000);
    const after = (await api().post('/v1/me/mail-token').set(as('konto-ewa')).expect(200)).body
      .access_token as string;
    await userinfo(after).expect(200);
  });

  it('processes a token once, keeps the latest logout and leaves other accounts alone', async () => {
    await api()
      .post('/v1/mailboxes')
      .set(h.auth)
      .send({ localPart: 'adam', domain: 'example.com', ownerSubject: 'konto-adam' })
      .expect(201);
    const adam = (await api().post('/v1/me/mail-token').set(as('konto-adam')).expect(200)).body
      .access_token as string;
    h.now.value = new Date(h.now.value.getTime() + 60_000);
    await logout(logoutToken('konto-ewa', 'j3', h.now.value)).expect(200);
    await logout(logoutToken('konto-ewa', 'j3', new Date(h.now.value.getTime() + 600_000))).expect(200);
    const stored = await h.pool.query<{ revoked_at: Date }>(
      "SELECT revoked_at FROM session_revocations WHERE subject = 'konto-ewa'",
    );
    expect(new Date(stored.rows[0]?.revoked_at ?? 0).getTime()).toBe(h.now.value.getTime());

    await logout(logoutToken('konto-ewa', 'j4', new Date(h.now.value.getTime() - 30_000))).expect(200);
    const kept = await h.pool.query<{ revoked_at: Date }>(
      "SELECT revoked_at FROM session_revocations WHERE subject = 'konto-ewa'",
    );
    expect(new Date(kept.rows[0]?.revoked_at ?? 0).getTime()).toBe(h.now.value.getTime());

    await api()
      .get('/mail-tokens/userinfo')
      .set({ authorization: `Bearer ${adam}` })
      .expect(200);
  });

  it('ends only the session named by a token that carries just the sid', async () => {
    const issue = (sessionId: string) =>
      api()
        .post('/v1/me/mail-token')
        .set({ authorization: `Bearer ${userToken('konto-ewa', 'nexus.mail', sessionId)}` });
    const userinfo = (token: string) =>
      api()
        .get('/mail-tokens/userinfo')
        .set({ authorization: `Bearer ${token}` });
    const ended = (await issue('sesja-a').expect(200)).body.access_token as string;
    const other = (await issue('sesja-b').expect(200)).body.access_token as string;
    await userinfo(ended).expect(200);

    await logout(logoutToken(null, 'j7', h.now.value, 'sesja-a')).expect(200);
    await userinfo(ended).expect(401);
    await userinfo(other).expect(200);
    await issue('sesja-a').expect(401);
    await issue('sesja-b').expect(200);
    expect((await h.pool.query('SELECT session_id FROM revoked_sessions')).rows).toEqual([
      { session_id: 'sesja-a' },
    ]);
    expect((await h.pool.query('SELECT 1 FROM session_revocations')).rows).toHaveLength(0);
  });

  it('ends only the session also when the token names the account, and records nothing for the account', async () => {
    await logout(logoutToken('konto-ewa', 'j10', h.now.value, 'sesja-e')).expect(200);
    expect((await h.pool.query('SELECT session_id FROM revoked_sessions')).rows).toEqual([
      { session_id: 'sesja-e' },
    ]);
    expect((await h.pool.query('SELECT 1 FROM session_revocations')).rows).toHaveLength(0);
  });

  it('forgets revoked sessions after the retention period', async () => {
    await logout(logoutToken(null, 'j8', h.now.value, 'sesja-c')).expect(200);
    h.now.value = new Date(h.now.value.getTime() + 3 * 24 * 3600 * 1000);
    await logout(logoutToken(null, 'j9', h.now.value, 'sesja-d')).expect(200);
    expect((await h.pool.query('SELECT session_id FROM revoked_sessions')).rows).toEqual([
      { session_id: 'sesja-d' },
    ]);
  });

  it('records a single-session logout without revoking an account and forgets old tokens', async () => {
    await logout(logoutToken(null, 'j5', h.now.value)).expect(200);
    expect((await h.pool.query('SELECT 1 FROM session_revocations')).rows).toHaveLength(0);
    expect((await h.pool.query('SELECT jti FROM logout_tokens')).rows).toEqual([{ jti: 'j5' }]);
    h.now.value = new Date(h.now.value.getTime() + 3 * 24 * 3600 * 1000);
    await logout(logoutToken(null, 'j6', h.now.value)).expect(200);
    expect((await h.pool.query('SELECT jti FROM logout_tokens')).rows).toEqual([{ jti: 'j6' }]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
