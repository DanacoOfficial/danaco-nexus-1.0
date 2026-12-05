// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/booking/booking-grants.test.ts
// Responsibility:   Implements booking-grants.test.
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
  logoutToken,
  MAIL_TOKEN_ISSUER,
  userToken,
} from '../test-support/harness.js';

const BOOKING_TOKEN = 'b'.repeat(40);

let h: Harness;
const api = () => request(h.app.getHttpServer());
const as = (subject: string) => ({ authorization: `Bearer ${userToken(subject)}` });
const webmail = { authorization: `Bearer ${BOOKING_TOKEN}` };

async function mailbox(localPart: string, owner: string): Promise<void> {
  await api()
    .post('/v1/mailboxes')
    .set(h.auth)
    .send({ localPart, domain: 'example.com', ownerSubject: owner })
    .expect(201);
}

beforeEach(async () => {
  h = await createHarness({ BOOKING_SERVICE_TOKENS: BOOKING_TOKEN });
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

describe('consent to booking pages', () => {
  it('needs a mailbox and names its address', async () => {
    const none = await api().put('/v1/me/booking-grant').set(as('konto-jan')).expect(409);
    expect(none.body.type).toContain('no-mailbox');
    await mailbox('jan', 'konto-jan');
    const granted = await api().put('/v1/me/booking-grant').set(as('konto-jan')).expect(200);
    expect(granted.body).toEqual({ address: 'jan@example.com' });
    // Repeating the consent changes nothing.
    await api().put('/v1/me/booking-grant').set(as('konto-jan')).expect(200);
  });

  it('is asked for with a person token only', async () => {
    await api().put('/v1/me/booking-grant').expect(401);
    await api().put('/v1/me/booking-grant').set(webmail).expect(401);
    await api().delete('/v1/me/booking-grant').expect(401);
  });
});

describe('mail token of a booking page', () => {
  async function granted(): Promise<void> {
    await mailbox('jan', 'konto-jan');
    await api().put('/v1/me/booking-grant').set(as('konto-jan')).expect(200);
  }

  it('is issued to the webmail without a session of the owner, for the mailbox of the owner', async () => {
    await granted();
    const response = await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toMatchObject({
      token_type: 'Bearer',
      expires_in: 300,
      address: 'jan@example.com',
    });
    const keys = (await api().get('/mail-tokens/jwks').expect(200)).body as { keys: JWK[] };
    const { payload } = await jwtVerify(response.body.access_token as string, createLocalJWKSet(keys), {
      issuer: MAIL_TOKEN_ISSUER,
      audience: 'nexus-mail',
      currentDate: h.now.value,
    });
    expect(payload).toMatchObject({ sub: 'konto-jan', email: 'jan@example.com', scope: 'mail' });
    // No Home session is named, so ending one does not end the page.
    expect(payload).not.toHaveProperty('sid');
    const info = await api()
      .get('/mail-tokens/userinfo')
      .set('authorization', `Bearer ${String(response.body.access_token)}`)
      .expect(200);
    expect(info.body).toMatchObject({ sub: 'konto-jan', email: 'jan@example.com' });
  });

  it('survives a sign-out of the owner, because it is issued after it', async () => {
    await granted();
    h.now.value = new Date(h.now.value.getTime() + 1_000);
    await api()
      .post('/v1/auth/backchannel-logout')
      .type('form')
      .send({ logout_token: logoutToken('konto-jan', 'jti-1', h.now.value) })
      .expect(200);
    h.now.value = new Date(h.now.value.getTime() + 1_000);
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(200);
  });

  it('is refused without consent, after the owner withdrew it, and to any other caller', async () => {
    await mailbox('jan', 'konto-jan');
    const none = await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(404);
    expect(none.body.type).toContain('booking-grant-not-found');
    await api().put('/v1/me/booking-grant').set(as('konto-jan')).expect(200);
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(200);
    await api().delete('/v1/me/booking-grant').set(as('konto-jan')).expect(204);
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(404);

    await api().post('/v1/booking-grants/konto-jan/mail-token').expect(401);
    // The tokens of the administration do not open this route, and the webmail's token opens nothing else.
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(h.auth).expect(401);
    await api().get('/v1/mailboxes').set(webmail).expect(401);
  });

  it('is not issued to anyone when no webmail token is configured', async () => {
    await h.app.close();
    h = await createHarness();
    await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(401);
  });

  it('is not issued for a locked account, and the consent of a deleted account is dropped', async () => {
    await granted();
    h.home.locked.add('konto-jan');
    const locked = await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(403);
    expect(locked.body.type).toContain('no-access');
    h.home.locked.delete('konto-jan');
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(200);

    h.home.deleted.add('konto-jan');
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(403);
    h.home.deleted.delete('konto-jan');
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(404);
  });

  it('is dropped by the account sync when Home no longer knows the account', async () => {
    await granted();
    h.home.deleted.add('konto-jan');
    h.now.value = new Date(h.now.value.getTime() + 25 * 3_600_000);
    await api().post('/v1/mailboxes/maintenance/sync-accounts').set(h.auth).expect(200);
    h.home.deleted.delete('konto-jan');
    await api().post('/v1/booking-grants/konto-jan/mail-token').set(webmail).expect(404);
  });

  it('refuses a malformed subject', async () => {
    await api().post('/v1/booking-grants/a%20b/mail-token').set(webmail).expect(400);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
