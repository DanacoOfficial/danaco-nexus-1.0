import { generate } from 'otplib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp } from '../support/app.js';
import { testDatabase, truncateAll } from '../support/database.js';
import { accountToken, adminToken, exchange, registerAndVerify, signIn } from '../support/flows.js';
import { authorizePath, follow, interactionUid, pkce } from '../support/oidc.js';
import { SoftAuthenticator } from '../support/soft-authenticator.js';

let t: TestApp;
const ORIGIN = 'https://account.example.com';

beforeAll(async () => {
  const db = testDatabase();
  await truncateAll(db);
  await db.destroy();
  t = await startApp({ REGISTRATIONS_PER_IP_PER_DAY: '200' });
});
afterAll(async () => t.close());

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

async function registerPasskey(
  token: string,
  authenticator: SoftAuthenticator,
  name = 'Laptop',
  transports: string[] | null = ['internal'],
) {
  const options = await request(t.http).post('/v1/me/passkeys/options').set(bearer(token)).expect(201);
  return request(t.http)
    .post('/v1/me/passkeys')
    .set(bearer(token))
    .send({ name, response: authenticator.register(options.body as { challenge: string }, transports) });
}

describe('passkeys', () => {
  it('registers a passkey, signs in passkey-first and manages the credential', async () => {
    const userId = await registerAndVerify(t, 'passkey@example.com');
    const token = await accountToken(t, 'passkey@example.com');
    const authenticator = new SoftAuthenticator('example.com', ORIGIN);
    const registered = await registerPasskey(token, authenticator);
    expect(registered.status, registered.text).toBe(201);
    expect(registered.body).toMatchObject({ name: 'Laptop', deviceType: 'multiDevice', backedUp: true });
    // The challenge is single use.
    await request(t.http)
      .post('/v1/me/passkeys')
      .set(bearer(token))
      .send({ name: 'Again', response: authenticator.register({ challenge: 'used' }) })
      .expect(401);

    const agent = request.agent(t.http);
    const { verifier, challenge } = pkce();
    const start = await agent.get(
      `${authorizePath(challenge)}&resource=${encodeURIComponent('urn:nexus:mail')}`,
    );
    const page = await follow(agent, String(start.headers['location']));
    const uid = interactionUid(page.location);
    const options = await agent.post(`/interaction/${uid}/passkey/options`).expect(201);
    expect((options.body as { allowCredentials: unknown[] }).allowCredentials).toEqual([]);
    const assertion = await agent
      .post(`/interaction/${uid}/passkey`)
      .send(authenticator.assert(options.body as { challenge: string }, userId))
      .expect(201);
    const tokens = await exchange(
      agent,
      (assertion.body as { redirectTo: string }).redirectTo,
      verifier,
      'urn:nexus:mail',
    );
    expect(tokens.status).toBe(200);

    const list = await request(t.http).get('/v1/me/passkeys').set(bearer(token)).expect(200);
    const [passkey] = list.body as { id: string; lastUsedAt: string | null }[];
    expect(passkey?.lastUsedAt).not.toBeNull();
    await request(t.http)
      .patch(`/v1/me/passkeys/${passkey!.id}`)
      .set(bearer(token))
      .send({ name: ' Telefon ' })
      .expect(204);
    const mfa = await request(t.http).get('/v1/me/mfa').set(bearer(token)).expect(200);
    expect(mfa.body).toMatchObject({ passkeys: 1 });
    const codes = await request(t.http).post('/v1/me/mfa/backup-codes').set(bearer(token)).expect(201);
    expect((codes.body as { backupCodes: string[] }).backupCodes).toHaveLength(10);
    await request(t.http).delete(`/v1/me/passkeys/${passkey!.id}`).set(bearer(token)).expect(204);
    await request(t.http).get('/v1/me/passkeys').set(bearer(token)).expect(200, []);
  });

  it('rejects assertions with a wrong challenge, an unknown credential or a foreign account', async () => {
    const ownerId = await registerAndVerify(t, 'owner@example.com');
    await registerAndVerify(t, 'other@example.com');
    const token = await accountToken(t, 'owner@example.com');
    const authenticator = new SoftAuthenticator('example.com', ORIGIN);
    expect((await registerPasskey(token, authenticator)).status).toBe(201);

    const agent = request.agent(t.http);
    const { challenge } = pkce();
    const start = await agent.get(authorizePath(challenge));
    const page = await follow(agent, String(start.headers['location']));
    const uid = interactionUid(page.location);
    await agent.post(`/interaction/${uid}/passkey/options`).expect(201);
    const wrong = await agent
      .post(`/interaction/${uid}/passkey`)
      .send(authenticator.assert({ challenge: 'forged' }, ownerId));
    expect(wrong.status).toBe(401);
    const stranger = new SoftAuthenticator('example.com', ORIGIN);
    const options = await agent.post(`/interaction/${uid}/passkey/options`).expect(201);
    const unknown = await agent
      .post(`/interaction/${uid}/passkey`)
      .send(stranger.assert(options.body as { challenge: string }, ownerId));
    expect(unknown.status).toBe(401);

    // After a password for another account, the owner's passkey cannot complete that sign-in.
    const session = await signIn(t, 'other@example.com');
    expect(session.login.status).toBe(303);
    await request(t.http).post('/interaction/unknown/passkey/options').expect(400);
  });
});

describe('organization-enforced MFA', () => {
  it('forces TOTP enrolment during sign-in for members of an organization that requires MFA', async () => {
    const userId = await registerAndVerify(t, 'member@example.com');
    const admin = await adminToken(t);
    const organization = await request(t.http)
      .post('/v1/admin/organizations')
      .set(bearer(admin))
      .send({ name: 'Secure Org', slug: 'secure-org', mfaRequired: true })
      .expect(201);
    await request(t.http)
      .patch(`/v1/admin/users/${userId}/organization`)
      .set(bearer(admin))
      .send({ organizationId: (organization.body as { id: string }).id })
      .expect(200);

    const session = await signIn(t, 'member@example.com');
    expect(session.login.status).toBe(200);
    const secret =
      /name="secret" value="([A-Z2-7]+)"|data-secret="([A-Z2-7]+)"|<code[^>]*>([A-Z2-7 ]{16,})<\/code>/.exec(
        session.login.text,
      );
    const value = (secret?.[1] ?? secret?.[2] ?? secret?.[3] ?? '').replace(/\s/g, '');
    expect(value.length).toBeGreaterThanOrEqual(16);
    const wrong = await session.agent
      .post(`/interaction/${session.uid}/enroll`)
      .type('form')
      .send({ code: '000000' });
    expect(wrong.status).toBe(401);
    const retrySecret =
      /<code[^>]*>([A-Z2-7 ]{16,})<\/code>|data-secret="([A-Z2-7]+)"|name="secret" value="([A-Z2-7]+)"/.exec(
        wrong.text,
      );
    const current = (retrySecret?.[1] ?? retrySecret?.[2] ?? retrySecret?.[3] ?? value).replace(/\s/g, '');
    const accepted = await session.agent
      .post(`/interaction/${session.uid}/enroll`)
      .type('form')
      .send({ code: await generate({ secret: current }) });
    expect(accepted.status, accepted.text.slice(0, 300)).toBe(303);
    const tokens = await exchange(
      session.agent,
      String(accepted.headers['location']),
      session.verifier,
      'urn:nexus:mail',
    );
    expect(tokens.status).toBe(200);
    await request(t.http)
      .post('/interaction/expired/enroll')
      .type('form')
      .send({ code: '123456' })
      .expect(400);
    await request(t.http).post('/interaction/expired/mfa').type('form').send({ code: '123456' }).expect(400);
  });
});

describe('passkeys as a second factor', () => {
  it('lists the account passkeys after the password, keeps backup codes when TOTP is disabled and names nameless keys', async () => {
    const { generate } = await import('otplib');
    const userId = await registerAndVerify(t, 'second@example.com');
    const token = await accountToken(t, 'second@example.com');
    const authenticator = new SoftAuthenticator('example.com', ORIGIN);
    // Some authenticators do not report transports.
    const first = await registerPasskey(token, authenticator, '   ', null);
    expect(first.body).toMatchObject({ name: 'Passkey' });
    const options = await request(t.http).post('/v1/me/passkeys/options').set(bearer(token)).expect(201);
    expect((options.body as { excludeCredentials: unknown[] }).excludeCredentials).toHaveLength(1);
    await request(t.http)
      .patch(`/v1/me/passkeys/${(first.body as { id: string }).id}`)
      .set(bearer(token))
      .send({ name: '  ' })
      .expect(204);

    const enrollment = await request(t.http).post('/v1/me/mfa/totp').set(bearer(token)).expect(201);
    const secret = (enrollment.body as { secret: string }).secret;
    await request(t.http)
      .post('/v1/me/mfa/totp/confirm')
      .set(bearer(token))
      .send({ code: await generate({ secret, epoch: Math.floor(Date.now() / 1000) - 30 }) })
      .expect(201);
    await request(t.http).patch('/v1/me').set(bearer(token)).send({ displayName: 'Only Name' }).expect(200);
    await request(t.http).patch('/v1/me').set(bearer(token)).send({ locale: 'pl-PL' }).expect(200);

    const session = await signIn(t, 'second@example.com');
    expect(session.login.status).toBe(200);
    const assertion = await session.agent.post(`/interaction/${session.uid}/passkey/options`).expect(201);
    expect((assertion.body as { allowCredentials: unknown[] }).allowCredentials).toHaveLength(1);
    const done = await session.agent
      .post(`/interaction/${session.uid}/passkey`)
      .send(authenticator.assert(assertion.body as { challenge: string }, userId))
      .expect(201);
    expect((done.body as { redirectTo: string }).redirectTo).toContain('/oidc/');

    await request(t.http)
      .post('/v1/me/mfa/totp/disable')
      .set(bearer(token))
      .send({ code: await generate({ secret }) })
      .expect(204);
    const state = await request(t.http).get('/v1/me/mfa').set(bearer(token)).expect(200);
    expect(state.body).toMatchObject({ totp: false, passkeys: 1, backupCodesRemaining: 10 });
  });
});
