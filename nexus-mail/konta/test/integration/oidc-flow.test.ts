import { decodeJwt, decodeProtectedHeader } from 'jose';
import { generate } from 'otplib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabase, truncateAll } from '../support/database.js';
import {
  linkToken,
  SERVICE_CLIENT,
  startApp,
  THIRD_PARTY_CLIENT,
  type TestApp,
  WEB_CLIENT,
} from '../support/app.js';
import { authorizePath, follow, interactionUid, pkce } from '../support/oidc.js';

let t: TestApp;
const password = 'Correct-Horse-Battery-2026';

beforeAll(async () => {
  const db = testDatabase();
  await truncateAll(db);
  await db.destroy();
  t = await startApp();
});
afterAll(async () => t.close());

async function registerAndVerify(email: string): Promise<string> {
  const server = t.http;
  await request(server)
    .post('/v1/registrations')
    .send({ email, password, displayName: 'Jan Kowalski' })
    .expect(202);
  const mail = t.mails.findLast((entry) => entry.to === email);
  const response = await request(server)
    .post('/v1/registrations/verify')
    .send({ token: linkToken(mail) })
    .expect(200);
  return (response.body as { userId: string }).userId;
}

async function signIn(email: string, resource: string[] = ['urn:nexus:mail', 'urn:nexus:accounts']) {
  const agent = request.agent(t.http);
  const { verifier, challenge } = pkce();
  const start = await agent.get(
    authorizePath(challenge, {}, WEB_CLIENT) +
      resource.map((entry) => `&resource=${encodeURIComponent(entry)}`).join(''),
  );
  const page = await follow(agent, String(start.headers['location']));
  const uid = interactionUid(page.location);
  const login = await agent.post(`/interaction/${uid}/login`).type('form').send({ email, password });
  return { agent, verifier, uid, login };
}

async function exchange(
  agent: ReturnType<typeof request.agent>,
  location: string,
  verifier: string,
  resource: string,
) {
  const callback = await follow(agent, location);
  const code = new URL(callback.location, 'http://127.0.0.1').searchParams.get('code');
  if (!code)
    throw new Error(
      `no authorization code: ${callback.status} ${callback.location} ${callback.text.slice(0, 300)}`,
    );
  const token = await agent
    .post('/oidc/token')
    .type('form')
    .send({
      grant_type: 'authorization_code',
      code,
      redirect_uri: WEB_CLIENT.redirect_uri,
      client_id: WEB_CLIENT.client_id,
      code_verifier: verifier,
      resource,
    });
  return token;
}

describe('OIDC authorization code flow with PKCE', () => {
  it('publishes discovery metadata that Stalwart can consume', async () => {
    const response = await request(t.http)
      .get('/oidc/.well-known/openid-configuration')
      .expect(200);
    const metadata = response.body as Record<string, unknown>;
    expect(metadata['issuer']).toBe('http://127.0.0.1/oidc');
    // Endpoint URLs follow the request host (the public host behind the reverse proxy in production).
    expect(String(metadata['jwks_uri'])).toMatch(/\/oidc\/jwks$/);
    expect(metadata['userinfo_endpoint']).toBeDefined();
    expect(metadata['code_challenge_methods_supported']).toEqual(['S256']);
    expect(metadata['response_types_supported']).toEqual(['code']);
    const jwks = await request(t.http).get('/oidc/jwks').expect(200);
    expect(
      (jwks.body as { keys: { kty: string; d?: string }[] }).keys.every(
        (key) => key.kty === 'EC' && key.d === undefined,
      ),
    ).toBe(true);
  });

  it('rejects authorization requests without PKCE', async () => {
    const response = await request(t.http).get(
      `/oidc/auth?client_id=${WEB_CLIENT.client_id}&redirect_uri=${encodeURIComponent(WEB_CLIENT.redirect_uri)}&response_type=code&scope=openid`,
    );
    expect(response.status).toBe(303);
    expect(String(response.headers['location'])).toContain('error=invalid_request');
  });

  it('issues a JWT access token the mail server accepts: audience, scope, email claim, ES256', async () => {
    await registerAndVerify('jan@example.com');
    const { agent, verifier, login } = await signIn('jan@example.com');
    expect(login.status).toBe(303);
    const token = await exchange(agent, String(login.headers['location']), verifier, 'urn:nexus:mail');
    expect(token.status).toBe(200);
    const body = token.body as {
      access_token: string;
      refresh_token: string;
      id_token: string;
      token_type: string;
    };
    expect(decodeProtectedHeader(body.access_token)).toMatchObject({ alg: 'ES256', typ: 'at+jwt' });
    const claims = decodeJwt(body.access_token);
    expect(claims).toMatchObject({
      iss: 'http://127.0.0.1/oidc',
      aud: 'nexus-mail',
      scope: 'mail',
      email: 'jan@example.com',
    });
    expect(Number(claims.exp) - Number(claims.iat)).toBe(300);
    expect(body.refresh_token).toBeTruthy();
    expect(decodeJwt(body.id_token)).toMatchObject({ email: 'jan@example.com', aud: WEB_CLIENT.client_id });
  });

  it('exchanges a refresh token for another resource and detects refresh token reuse', async () => {
    const { agent, verifier, login } = await signIn('jan@example.com');
    const first = await exchange(agent, String(login.headers['location']), verifier, 'urn:nexus:mail');
    const refreshToken = (first.body as { refresh_token: string }).refresh_token;
    const second = await agent
      .post('/oidc/token')
      .type('form')
      .send({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: WEB_CLIENT.client_id,
        resource: 'urn:nexus:accounts',
      })
      .expect(200);
    const rotated = second.body as { access_token: string; refresh_token: string };
    expect(rotated.refresh_token).not.toBe(refreshToken);
    expect(decodeJwt(rotated.access_token)).toMatchObject({ aud: 'nexus-accounts', scope: 'account' });

    const me = await agent.get('/v1/me').set('authorization', `Bearer ${rotated.access_token}`).expect(200);
    expect(me.body).toMatchObject({
      email: 'jan@example.com',
      emailVerified: true,
      displayName: 'Jan Kowalski',
    });

    const replay = await agent
      .post('/oidc/token')
      .type('form')
      .send({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: WEB_CLIENT.client_id });
    expect(replay.status).toBe(400);
    expect((replay.body as { error: string }).error).toBe('invalid_grant');
    const afterReuse = await agent
      .post('/oidc/token')
      .type('form')
      .send({
        grant_type: 'refresh_token',
        refresh_token: rotated.refresh_token,
        client_id: WEB_CLIENT.client_id,
      });
    expect(afterReuse.status).toBe(400);
    const events = await t.db
      .selectFrom('security_events')
      .select('type')
      .where('type', '=', 'refresh_token_reuse')
      .execute();
    expect(events.length).toBeGreaterThan(0);
  });

  it('does not grant administrative scopes to regular users', async () => {
    const { agent, verifier, login } = await signIn('jan@example.com', ['urn:nexus:accounts']);
    const token = await exchange(agent, String(login.headers['location']), verifier, 'urn:nexus:accounts');
    const claims = decodeJwt((token.body as { access_token: string }).access_token);
    expect(String(claims['scope'])).not.toContain('accounts:admin');
    await agent
      .get('/v1/admin/users')
      .set('authorization', `Bearer ${(token.body as { access_token: string }).access_token}`)
      .expect(403);
  });

  it('refuses the wrong password with a generic message and locks the account after repeated failures', async () => {
    const server = t.http;
    for (let attempt = 0; attempt < t.config.LOGIN_MAX_FAILURES; attempt += 1) {
      const agent = request.agent(server);
      const { challenge } = pkce();
      const start = await agent.get(authorizePath(challenge));
      const page = await follow(agent, String(start.headers['location']));
      const response = await agent
        .post(`/interaction/${interactionUid(page.location)}/login`)
        .type('form')
        .send({ email: 'jan@example.com', password: 'wrong' });
      expect(response.status).toBe(401);
      expect(response.text).toContain('The e-mail address or password is incorrect.');
    }
    const { login } = await signIn('jan@example.com');
    expect(login.status).toBe(423);
    await t.db
      .updateTable('users')
      .set({ locked_until: null, failed_login_count: 0 })
      .where('email', '=', 'jan@example.com')
      .execute();
  });

  it('answers an unknown address exactly like a wrong password', async () => {
    const { login } = await signIn('nobody@example.com');
    expect(login.status).toBe(401);
    expect(login.text).toContain('The e-mail address or password is incorrect.');
  });

  it('requires the TOTP second factor once enabled and rejects code reuse', async () => {
    const userId = (
      await t.db
        .selectFrom('users')
        .select('id')
        .where('email', '=', 'jan@example.com')
        .executeTakeFirstOrThrow()
    ).id;
    const { TotpService } = await import('../../src/mfa/totp.service.js');
    const totp = t.app.get(TotpService);
    const enrollment = await totp.begin(userId, 'jan@example.com');
    await totp.confirm(
      userId,
      await generate({ secret: enrollment.secret, epoch: Math.floor(Date.now() / 1000) - 30 }),
    );

    const { agent, verifier, uid, login } = await signIn('jan@example.com');
    expect(login.status).toBe(200);
    expect(login.text).toContain('one-time-code');
    const wrong = await agent
      .post(`/interaction/${uid}/mfa`)
      .type('form')
      .send({ method: 'totp', code: '000000' });
    expect(wrong.status).toBe(401);
    const code = await generate({ secret: enrollment.secret });
    const accepted = await agent.post(`/interaction/${uid}/mfa`).type('form').send({ method: 'totp', code });
    expect(accepted.status).toBe(303);
    const token = await exchange(agent, String(accepted.headers['location']), verifier, 'urn:nexus:mail');
    expect(token.status).toBe(200);

    const again = await signIn('jan@example.com');
    const reused = await again.agent
      .post(`/interaction/${again.uid}/mfa`)
      .type('form')
      .send({ method: 'totp', code });
    expect(reused.status).toBe(401);
  });

  it('asks for consent for third-party clients and honours a refusal', async () => {
    const agent = request.agent(t.http);
    const { challenge } = pkce();
    await registerAndVerify('ola@example.com');
    const start = await agent.get(authorizePath(challenge, { scope: 'openid email' }, THIRD_PARTY_CLIENT));
    const page = await follow(agent, String(start.headers['location']));
    const uid = interactionUid(page.location);
    const login = await agent
      .post(`/interaction/${uid}/login`)
      .type('form')
      .send({ email: 'ola@example.com', password });
    const consentPage = await follow(agent, String(login.headers['location']));
    expect(consentPage.text).toContain('Partner App');
    const denied = await agent.post(`/interaction/${interactionUid(consentPage.location)}/abort`);
    const callback = await follow(agent, String(denied.headers['location']));
    expect(new URL(callback.location).searchParams.get('error')).toBe('access_denied');
  });

  it('issues client-credentials tokens to registered service clients', async () => {
    const response = await request(t.http)
      .post('/oidc/token')
      .auth(SERVICE_CLIENT.client_id, SERVICE_CLIENT.secret)
      .type('form')
      .send({ grant_type: 'client_credentials', scope: 'accounts:admin', resource: 'urn:nexus:accounts' });
    expect(response.status, response.text).toBe(200);
    const accessToken = (response.body as { access_token: string }).access_token;
    expect(decodeJwt(accessToken)).toMatchObject({
      aud: 'nexus-accounts',
      scope: 'accounts:admin',
      client_id: SERVICE_CLIENT.client_id,
    });
    const users = await request(t.http)
      .get('/v1/admin/users?query=example')
      .set('authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect((users.body as { total: number }).total).toBeGreaterThanOrEqual(2);
  });
});
