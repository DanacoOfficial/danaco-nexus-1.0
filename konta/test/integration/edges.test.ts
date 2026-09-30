import { decodeJwt } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestApp, THIRD_PARTY_CLIENT, WEB_CLIENT } from '../support/app.js';
import { testDatabase, truncateAll } from '../support/database.js';
import { adminToken, exchange, PASSWORD, registerAndVerify } from '../support/flows.js';
import { authorizePath, follow, interactionUid, pkce } from '../support/oidc.js';

let t: TestApp;

beforeAll(async () => {
  const db = testDatabase();
  await truncateAll(db);
  await db.destroy();
  t = await startApp({ REGISTRATIONS_PER_IP_PER_DAY: '200' });
});
afterAll(async () => t.close());

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const NIL = '00000000-0000-4000-8000-000000000000';

async function interaction(client = WEB_CLIENT, extra: Record<string, string> = {}) {
  const agent = request.agent(t.http);
  const { verifier, challenge } = pkce();
  const start = await agent.get(authorizePath(challenge, extra, client));
  const page = await follow(agent, String(start.headers['location']));
  return { agent, verifier, page, uid: interactionUid(page.location) };
}

/** Signs an administrator in through the web client and asks for the administrative scope. */
async function userAdminToken(email: string): Promise<string> {
  const { agent, verifier, uid } = await interaction(WEB_CLIENT, {
    scope: 'openid email profile account accounts:admin',
    resource: 'urn:nexus:accounts',
  });
  const login = await agent
    .post(`/interaction/${uid}/login`)
    .type('form')
    .send({ email, password: PASSWORD });
  const token = await exchange(agent, String(login.headers['location']), verifier, 'urn:nexus:accounts');
  return (token.body as { access_token: string }).access_token;
}

describe('administrators signed in as users', () => {
  it('may administer others but not disable or demote themselves', async () => {
    const adminId = await registerAndVerify(t, 'root@example.com');
    const service = await adminToken(t);
    await request(t.http)
      .patch(`/v1/admin/users/${adminId}/roles`)
      .set(bearer(service))
      .send({ roles: ['admin'] })
      .expect(200);
    const token = await userAdminToken('root@example.com');
    expect(String(decodeJwt(token)['scope'])).toContain('accounts:admin');

    await request(t.http).get('/v1/admin/users').set(bearer(token)).expect(200);
    const selfDisable = await request(t.http)
      .post(`/v1/admin/users/${adminId}/disable`)
      .set(bearer(token))
      .expect(409);
    expect(selfDisable.body.code).toBe('self_disable');
    const selfDemotion = await request(t.http)
      .patch(`/v1/admin/users/${adminId}/roles`)
      .set(bearer(token))
      .send({ roles: ['support'] })
      .expect(409);
    expect(selfDemotion.body.code).toBe('self_demotion');
    await request(t.http)
      .patch(`/v1/admin/users/${adminId}/roles`)
      .set(bearer(token))
      .send({ roles: ['admin', 'admin'] })
      .expect(200);

    for (const path of ['disable', 'enable']) {
      await request(t.http).post(`/v1/admin/users/${NIL}/${path}`).set(bearer(token)).expect(404);
    }
    await request(t.http)
      .patch(`/v1/admin/users/${NIL}/roles`)
      .set(bearer(token))
      .send({ roles: [] })
      .expect(404);
    await request(t.http)
      .patch(`/v1/admin/users/${NIL}/organization`)
      .set(bearer(token))
      .send({ organizationId: null })
      .expect(404);
    await request(t.http).get('/v1/admin/users/not-a-uuid').set(bearer(token)).expect(400);

    // Losing the role takes effect immediately, even with a token that still carries the scope.
    await request(t.http)
      .patch(`/v1/admin/users/${adminId}/roles`)
      .set(bearer(service))
      .send({ roles: [] })
      .expect(200);
    await request(t.http).get('/v1/admin/users').set(bearer(token)).expect(403);
  });

  it('re-enables an unverified account as pending', async () => {
    await request(t.http)
      .post('/v1/registrations')
      .send({ email: 'unverified@example.com', password: PASSWORD, displayName: 'U' })
      .expect(202);
    const service = await adminToken(t);
    const found = await request(t.http)
      .get('/v1/admin/users?query=unverified')
      .set(bearer(service))
      .expect(200);
    const id = (found.body as { users: { id: string }[] }).users[0]!.id;
    await request(t.http).post(`/v1/admin/users/${id}/enable`).set(bearer(service)).expect(204);
    const user = await request(t.http).get(`/v1/admin/users/${id}`).set(bearer(service)).expect(200);
    expect(user.body).toMatchObject({ status: 'pending', emailVerified: false });
  });
});

describe('sign-in interaction edges', () => {
  it('renders provider errors as problem documents', async () => {
    const response = await request(t.http).get(
      '/oidc/auth?client_id=unknown-client&response_type=code&scope=openid',
    );
    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body).toMatchObject({ code: 'invalid_client' });
  });

  it('shows the login page with a hint and rejects mismatched or expired interactions', async () => {
    const { agent, uid } = await interaction(WEB_CLIENT, { login_hint: 'hint@example.com' });
    const page = await agent.get(`/interaction/${uid}`).set('accept-language', 'en-US').expect(200);
    expect(page.text).toContain('hint@example.com');
    expect(page.headers['content-security-policy']).toContain('nonce-');
    // The sign-in form ends in a redirect to the client, which form-action must allow.
    expect(page.headers['content-security-policy']).toContain(
      `form-action 'self' ${new URL(WEB_CLIENT.redirect_uri).origin};`,
    );
    await agent.get('/interaction/other-uid').expect(400);
    await request(t.http).get(`/interaction/${uid}`).expect(400);
    await request(t.http)
      .post(`/interaction/${uid}/login`)
      .type('form')
      .send({ email: 'a@example.com', password: 'x' })
      .expect(400);
    const malformed = await agent
      .post(`/interaction/${uid}/login`)
      .type('form')
      .send({ email: 'not-an-email' });
    expect(malformed.status).toBe(401);
    await request(t.http).post('/interaction/missing/passkey').send({}).expect(401);
    await request(t.http).post('/interaction/missing/abort').expect(400);
    await request(t.http).post('/interaction/missing/consent').expect(400);
  });

  it('asks third-party clients for consent and issues a code after approval', async () => {
    await registerAndVerify(t, 'consent@example.com');
    const { agent, verifier, uid } = await interaction(THIRD_PARTY_CLIENT, { scope: 'openid email' });
    const login = await agent
      .post(`/interaction/${uid}/login`)
      .type('form')
      .send({ email: 'consent@example.com', password: PASSWORD });
    const consent = await follow(agent, String(login.headers['location']));
    expect(consent.text).toContain('Partner App');
    const consentUid = interactionUid(consent.location);
    await agent.post('/interaction/wrong/consent').expect(400);
    const approved = await agent.post(`/interaction/${consentUid}/consent`).expect(303);
    const callback = await follow(agent, String(approved.headers['location']));
    const code = new URL(callback.location).searchParams.get('code');
    expect(code).toBeTruthy();
    const token = await agent.post('/oidc/token').type('form').send({
      grant_type: 'authorization_code',
      code,
      redirect_uri: THIRD_PARTY_CLIENT.redirect_uri,
      client_id: THIRD_PARTY_CLIENT.client_id,
      code_verifier: verifier,
    });
    expect(token.status, token.text).toBe(200);
  });

  it('asks for consent to resource scopes of a third-party client', async () => {
    await registerAndVerify(t, 'resource-consent@example.com');
    const { agent, uid } = await interaction(THIRD_PARTY_CLIENT, {
      scope: 'openid mail',
      resource: 'urn:nexus:mail',
    });
    const login = await agent
      .post(`/interaction/${uid}/login`)
      .type('form')
      .send({ email: 'resource-consent@example.com', password: PASSWORD });
    const consent = await follow(agent, String(login.headers['location']));
    expect(consent.text).toContain('mail');
    const approved = await agent.post(`/interaction/${interactionUid(consent.location)}/consent`).expect(303);
    const callback = await follow(agent, String(approved.headers['location']));
    expect(new URL(callback.location).searchParams.get('code')).toBeTruthy();
  });

  it('rejects malformed second-factor and enrolment forms and a passkey of another account', async () => {
    const { generate } = await import('otplib');
    const { TotpService } = await import('../../src/mfa/totp.service.js');
    const { SoftAuthenticator } = await import('../support/soft-authenticator.js');
    const { accountToken } = await import('../support/flows.js');
    const id = await registerAndVerify(t, 'forms@example.com');
    const totp = t.app.get(TotpService);
    const enrollment = await totp.begin(id, 'forms@example.com');
    await totp.confirm(id, await generate({ secret: enrollment.secret }));

    const strangerId = await registerAndVerify(t, 'stranger@example.com');
    const strangerToken = await accountToken(t, 'stranger@example.com');
    const stranger = new SoftAuthenticator('example.com', 'https://account.example.com');
    const options = await request(t.http)
      .post('/v1/me/passkeys/options')
      .set(bearer(strangerToken))
      .expect(201);
    await request(t.http)
      .post('/v1/me/passkeys')
      .set(bearer(strangerToken))
      .send({ name: 'Key', response: stranger.register(options.body as { challenge: string }) })
      .expect(201);

    const { agent, uid } = await interaction();
    const login = await agent
      .post(`/interaction/${uid}/login`)
      .type('form')
      .send({ email: 'forms@example.com', password: PASSWORD });
    expect(login.status).toBe(200);
    const malformed = await agent
      .post(`/interaction/${uid}/mfa`)
      .type('form')
      .send({ method: 'sms', code: '1' });
    expect(malformed.status).toBe(401);
    const badEnrollment = await agent
      .post(`/interaction/${uid}/enroll`)
      .type('form')
      .send({ code: 'x'.repeat(40) });
    expect(badEnrollment.status).toBe(401);
    const assertionOptions = await agent.post(`/interaction/${uid}/passkey/options`).expect(201);
    const foreign = await agent
      .post(`/interaction/${uid}/passkey`)
      .send(stranger.assert(assertionOptions.body as { challenge: string }, strangerId));
    expect(foreign.status).toBe(401);
    expect(foreign.body).toMatchObject({ title: 'The passkey belongs to another account.' });
  });

  it('extends an existing third-party grant with a resource scope on a second consent', async () => {
    await registerAndVerify(t, 'extend@example.com');
    const first = await interaction(THIRD_PARTY_CLIENT, { scope: 'openid email' });
    const login = await first.agent
      .post(`/interaction/${first.uid}/login`)
      .type('form')
      .send({ email: 'extend@example.com', password: PASSWORD });
    const consent = await follow(first.agent, String(login.headers['location']));
    const approved = await first.agent
      .post(`/interaction/${interactionUid(consent.location)}/consent`)
      .expect(303);
    await follow(first.agent, String(approved.headers['location']));

    const { challenge } = pkce();
    const again = await first.agent.get(
      authorizePath(
        challenge,
        { scope: 'openid email mail', resource: 'urn:nexus:mail' },
        THIRD_PARTY_CLIENT,
      ),
    );
    const second = await follow(first.agent, String(again.headers['location']));
    expect(second.text).toContain('mail');
    const extended = await first.agent
      .post(`/interaction/${interactionUid(second.location)}/consent`)
      .expect(303);
    const callback = await follow(first.agent, String(extended.headers['location']));
    expect(new URL(callback.location).searchParams.get('code')).toBeTruthy();
  });
});
