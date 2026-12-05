// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mail-tokens/mail-tokens.test.ts
// Responsibility:   Implements mail-tokens.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createLocalJWKSet, type JWK, jwtVerify } from 'jose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createHarness,
  type Harness,
  MAIL_TOKEN_ISSUER,
  PREVIOUS_MAIL_TOKEN_KEY,
  userToken,
} from '../test-support/harness.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());
const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });

async function mailbox(localPart: string, owner: string): Promise<{ id: string; address: string }> {
  const response = await api()
    .post('/v1/mailboxes')
    .set(h.auth)
    .send({ localPart, domain: 'example.com', ownerSubject: owner })
    .expect(201);
  return response.body as { id: string; address: string };
}

async function keySet() {
  const response = await api().get('/mail-tokens/jwks').expect(200);
  return createLocalJWKSet(response.body as { keys: JWK[] });
}

beforeEach(async () => {
  h = await createHarness();
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

describe('mail-server token issuer', () => {
  it('publishes discovery metadata for the OIDC directory of the mail server', async () => {
    const response = await api().get('/mail-tokens/.well-known/openid-configuration').expect(200);
    expect(response.headers['cache-control']).toBe('public, max-age=300');
    expect(response.body).toMatchObject({
      issuer: MAIL_TOKEN_ISSUER,
      jwks_uri: `${MAIL_TOKEN_ISSUER}/jwks`,
      userinfo_endpoint: `${MAIL_TOKEN_ISSUER}/userinfo`,
      authorization_endpoint: 'https://home.example.com/oauth/authorize',
      token_endpoint: 'https://home.example.com/oauth/token',
      scopes_supported: ['mail'],
      id_token_signing_alg_values_supported: ['ES256'],
    });
  });

  it('publishes public signing keys only, with the previous key during a rotation', async () => {
    const single = await api().get('/mail-tokens/jwks').expect(200);
    expect(single.headers['cache-control']).toBe('public, max-age=300');
    const [key] = single.body.keys as JWK[];
    expect(single.body.keys).toHaveLength(1);
    expect(key).toMatchObject({ kty: 'EC', crv: 'P-256', alg: 'ES256', use: 'sig' });
    expect(key?.kid).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(key).not.toHaveProperty('d');

    await h.app.close();
    h = await createHarness({ MAIL_TOKEN_PREVIOUS_KEY: PREVIOUS_MAIL_TOKEN_KEY });
    const rotated = (await api().get('/mail-tokens/jwks').expect(200)).body.keys as JWK[];
    expect(rotated).toHaveLength(2);
    expect(rotated[0]?.kid).toBe(key?.kid);
    expect(rotated[1]?.kid).not.toBe(key?.kid);
  });
});

describe('mail token exchange', () => {
  it('signs a short token naming the first mailbox of the account', async () => {
    const first = await mailbox('ewa', 'konto-ewa');
    await mailbox('ewa.biuro', 'konto-ewa');
    const response = await api().post('/v1/me/mail-token').set(as('konto-ewa')).expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toMatchObject({ token_type: 'Bearer', expires_in: 300, address: first.address });
    const { payload, protectedHeader } = await jwtVerify(
      response.body.access_token as string,
      await keySet(),
      {
        issuer: MAIL_TOKEN_ISSUER,
        audience: 'nexus-mail',
        currentDate: h.now.value,
      },
    );
    expect(protectedHeader).toMatchObject({ alg: 'ES256', typ: 'at+jwt' });
    expect(payload).toMatchObject({
      sub: 'konto-ewa',
      email: 'ewa@example.com',
      name: 'Name konto-ewa',
      scope: 'mail',
    });
    expect(Number(payload.exp) - Number(payload.iat)).toBe(300);
    expect(payload.jti).toEqual(expect.any(String));
  });

  it('falls back to another own mailbox when the sign-in mailbox is deleted', async () => {
    const first = await mailbox('ewa', 'konto-ewa');
    await mailbox('ewa.biuro', 'konto-ewa');
    await api().delete(`/v1/mailboxes/${first.id}`).set(h.auth).expect(204);
    const response = await api().post('/v1/me/mail-token').set(as('konto-ewa')).expect(200);
    expect(response.body.address).toBe('ewa.biuro@example.com');
  });

  it('refuses an account without a mailbox, a signed-out session, a locked account and no token', async () => {
    const none = await api().post('/v1/me/mail-token').set(as('konto-bez')).expect(409);
    expect(none.body.type).toContain('no-mailbox');
    await mailbox('ola', 'konto-ola');
    h.home.signedOut.add('konto-ola');
    await api().post('/v1/me/mail-token').set(as('konto-ola')).expect(401);
    h.home.signedOut.clear();
    h.home.locked.add('konto-ola');
    const locked = await api().post('/v1/me/mail-token').set(as('konto-ola')).expect(403);
    expect(locked.body.type).toContain('no-access');
    await api().post('/v1/me/mail-token').expect(401);
    await api().post('/v1/me/mail-token').set(h.auth).expect(401);
  });

  it('refuses a token Home attributes to another account', async () => {
    await mailbox('ola', 'konto-ola');
    h.home.byToken = () =>
      Promise.resolve({ subject: 'konto-inne', access: true, reason: null, email: null, name: null });
    const refused = await api().post('/v1/me/mail-token').set(as('konto-ola')).expect(401);
    expect(refused.body).not.toHaveProperty('access_token');
  });

  it('uses the address as the name when Home has none', async () => {
    await mailbox('ola', 'konto-ola');
    h.home.byToken = () =>
      Promise.resolve({ subject: 'konto-ola', access: true, reason: null, email: null, name: null });
    const response = await api().post('/v1/me/mail-token').set(as('konto-ola')).expect(200);
    const info = await api()
      .get('/mail-tokens/userinfo')
      .set({ authorization: `Bearer ${response.body.access_token as string}` })
      .expect(200);
    expect(info.body).toEqual({ sub: 'konto-ola', email: 'ola@example.com', name: 'ola@example.com' });
  });
});

describe('mail token userinfo', () => {
  it('answers for valid tokens of this issuer only', async () => {
    await mailbox('ewa', 'konto-ewa');
    const token = (await api().post('/v1/me/mail-token').set(as('konto-ewa')).expect(200)).body
      .access_token as string;
    const info = await api()
      .get('/mail-tokens/userinfo')
      .set({ authorization: `Bearer ${token}` })
      .expect(200);
    expect(info.body).toEqual({ sub: 'konto-ewa', email: 'ewa@example.com', name: 'Name konto-ewa' });
    await api().get('/mail-tokens/userinfo').expect(401);
    await api().get('/mail-tokens/userinfo').set({ authorization: 'Bearer a.b.c' }).expect(401);
    await api()
      .get('/mail-tokens/userinfo')
      .set({ authorization: `Basic ${token}` })
      .expect(401);
    h.now.value = new Date(h.now.value.getTime() + 10 * 60 * 1000);
    await api()
      .get('/mail-tokens/userinfo')
      .set({ authorization: `Bearer ${token}` })
      .expect(401);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
