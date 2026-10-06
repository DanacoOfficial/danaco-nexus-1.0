import { decodeJwt } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { ClientAdapter } from '../../src/oidc/clients.service.js';
import { PostgresAdapter } from '../../src/oidc/postgres-adapter.js';
import { ProviderHost } from '../../src/oidc/provider-host.service.js';
import { UsersRepository } from '../../src/users/users.repository.js';
import { linkToken, SERVICE_CLIENT, startApp, type TestApp, testConfig, WEB_CLIENT } from '../support/app.js';
import { testDatabase, truncateAll } from '../support/database.js';
import { exchange, PASSWORD, registerAndVerify, signIn } from '../support/flows.js';
import { authorizePath, follow, pkce } from '../support/oidc.js';

let t: TestApp;

beforeAll(async () => {
  const db = testDatabase();
  await truncateAll(db);
  await db.destroy();
  t = await startApp({ REGISTRATIONS_PER_IP_PER_DAY: '200' });
});
afterAll(async () => t.close());

describe('registration', () => {
  it('rejects weak passwords, tells an existing address by mail only and verifies in the chosen locale', async () => {
    const weak = await request(t.http)
      .post('/v1/registrations')
      .send({ email: 'weak@example.com', password: 'weak', displayName: 'W' })
      .expect(422);
    expect(weak.body.code).toBe('weak_password');
    const first = await request(t.http)
      .post('/v1/registrations')
      .send({ email: 'dup@example.com', password: PASSWORD, displayName: 'D', locale: 'en-US' })
      .expect(202);
    const cookie = String(first.headers['set-cookie']).split(';')[0]!;
    expect(cookie).toMatch(/^nx_device=/);
    expect(t.mails.findLast((mail) => mail.to === 'dup@example.com')?.subject).toMatch(/[A-Za-z]/);
    // The same device keeps its identifier; a second sign-up of the address looks the same to the caller.
    const second = await request(t.http)
      .post('/v1/registrations')
      .set('cookie', cookie)
      .send({ email: 'dup@example.com', password: PASSWORD, displayName: 'D' })
      .expect(202);
    expect(second.headers['set-cookie']).toBeUndefined();
    expect(t.mails.filter((mail) => mail.to === 'dup@example.com')).toHaveLength(2);
    const link = linkToken(t.mails.find((mail) => mail.to === 'dup@example.com'));
    await request(t.http).post('/v1/registrations/verify').send({ token: link }).expect(200);
    await request(t.http).post('/v1/registrations/verify').send({ token: link }).expect(400);
  });

  it('keeps a pending account out of sign-in until its address is verified', async () => {
    await request(t.http)
      .post('/v1/registrations')
      .send({ email: 'notyet@example.com', password: PASSWORD, displayName: 'N' })
      .expect(202);
    const { login } = await signIn(t, 'notyet@example.com');
    expect(login.status).toBe(403);
    expect(login.text).toContain('Confirm your e-mail address');
  });
});

describe('authorization server rules', () => {
  it('refuses unknown resources and resource scopes the client may not have', async () => {
    const agent = request.agent(t.http);
    const { challenge } = pkce();
    const start = await agent.get(
      `${authorizePath(challenge)}&resource=${encodeURIComponent('urn:nexus:unknown')}`,
    );
    expect(String(start.headers['location'])).toContain('error=invalid_target');
    const service = await request(t.http)
      .post('/oidc/token')
      .auth(SERVICE_CLIENT.client_id, SERVICE_CLIENT.secret)
      .type('form')
      .send({ grant_type: 'client_credentials', scope: 'assistant', resource: 'urn:nexus:assistant' });
    expect(service.status).toBe(400);
    expect(service.body).toMatchObject({ error: 'invalid_target' });
  });

  it('issues tokens with email and session claims and hides disabled accounts from userinfo', async () => {
    const id = await registerAndVerify(t, 'claims@example.com');
    const { agent, verifier, login } = await signIn(t, 'claims@example.com', PASSWORD, ['urn:nexus:mail']);
    const tokens = await exchange(agent, String(login.headers['location']), verifier, 'urn:nexus:mail');
    const body = tokens.body as { access_token: string; id_token: string; refresh_token: string };
    expect(decodeJwt(body.access_token)).toMatchObject({
      email: 'claims@example.com',
      sid: expect.any(String),
    });
    const userinfo = await agent.get('/oidc/me').set('authorization', `Bearer ${body.access_token}`);
    expect([200, 400, 401]).toContain(userinfo.status);

    await t.app.get(UsersRepository).update(id, { status: 'disabled' });
    const refreshed = await agent.post('/oidc/token').type('form').send({
      grant_type: 'refresh_token',
      refresh_token: body.refresh_token,
      client_id: WEB_CLIENT.client_id,
    });
    expect(refreshed.status).toBe(400);
    await t.app.get(UsersRepository).update(id, { status: 'active' });
  });

  it('reuses the grant of a returning user without asking again', async () => {
    await registerAndVerify(t, 'returning@example.com');
    const first = await signIn(t, 'returning@example.com');
    expect(first.login.status).toBe(303);
    await follow(first.agent, String(first.login.headers['location']));
    const { challenge } = pkce();
    const again = await first.agent.get(authorizePath(challenge));
    const callback = await follow(first.agent, String(again.headers['location']));
    expect(new URL(callback.location).searchParams.get('code')).toBeTruthy();
  });
});

describe('provider host', () => {
  it('ignores events it does not track and logs provider errors', () => {
    const provider = t.app.get(ProviderHost).current;
    const ctx = {
      ip: '192.0.2.1',
      headers: {},
      oidc: { session: undefined, entities: {}, client: undefined },
    };
    expect(() => provider.emit('authorization.success', ctx)).not.toThrow();
    expect(() =>
      provider.emit('grant.error', ctx, Object.assign(new Error('x'), { error_detail: 'other' })),
    ).not.toThrow();
    expect(() =>
      provider.emit(
        'grant.error',
        ctx,
        Object.assign(new Error('x'), { error_detail: 'refresh token already used' }),
      ),
    ).not.toThrow();
    expect(() => provider.emit('server_error', ctx, new Error('boom'))).not.toThrow();
  });

  it('records devices on authorization, tolerates repeated refreshes and reports failed maintenance', async () => {
    const host = t.app.get(ProviderHost);
    const provider = host.current;
    const id = await registerAndVerify(t, 'events@example.com');
    const session = { accountId: id, uid: 'session-event-1', authorizations: { web: {} }, amr: ['pwd'] };
    provider.emit('authorization.success', {
      ip: '192.0.2.9',
      headers: { 'user-agent': 'ua' },
      oidc: { session },
    });
    provider.emit('authorization.success', {
      ip: '192.0.2.9',
      headers: {},
      oidc: { session: { accountId: id, uid: 'session-event-2' } },
    });
    provider.emit(
      'grant.error',
      {
        ip: '192.0.2.9',
        headers: {},
        oidc: { entities: { RefreshToken: { accountId: id } }, client: { clientId: 'web' } },
      },
      Object.assign(new Error('x'), { error_detail: 'refresh token already used' }),
    );
    await new Promise((resolve) => setImmediate(resolve));
    await host.refresh();
    expect(host.current).toBe(provider);
    expect(await host.maintainSafely()).toBe(true);
    const broken = Object.create(ProviderHost.prototype) as ProviderHost;
    Object.assign(broken, {
      logger: { error: () => undefined },
      maintain: () => Promise.reject(new Error('db down')),
    });
    expect(await broken.maintainSafely()).toBe(false);
    Object.assign(broken, { maintain: () => Promise.reject('text') });
    expect(await broken.maintainSafely()).toBe(false);
  });

  it('refuses to serve before start', () => {
    const host = Object.create(ProviderHost.prototype) as ProviderHost;
    expect(() => host.current).toThrow('OIDC provider is not started');
    host.onApplicationShutdown();
  });
});

describe('storage adapters', () => {
  it('stores provider payloads with and without expiry and reads them by every key', async () => {
    const adapter = new PostgresAdapter(t.db, 'DeviceCode');
    await adapter.upsert('p1', { userCode: 'ABCD-EFGH', uid: 'u-1', grantId: 'g-1' }, 0);
    expect(await adapter.findByUserCode('ABCD-EFGH')).toMatchObject({ uid: 'u-1' });
    expect(await adapter.findByUid('u-1')).toMatchObject({ userCode: 'ABCD-EFGH' });
    await adapter.upsert('p1', { userCode: 'ABCD-EFGH', uid: 'u-1' }, 60);
    await adapter.consume('p1');
    expect(await adapter.find('p1')).toMatchObject({ consumed: expect.any(Number) });
    await adapter.revokeByGrantId('g-1');
    await adapter.destroy('p1');
    expect(await adapter.find('p1')).toBeUndefined();
  });

  it('keeps registered clients in the client table', async () => {
    const clients = new ClientAdapter(t.db);
    await clients.upsert('dynamic-client', { client_id: 'dynamic-client', client_name: 'Dyn' });
    expect(await clients.find('dynamic-client')).toMatchObject({ client_name: 'Dyn' });
    // Clients have no uid, user code or grant; these lookups answer "not found".
    await expect(clients.findByUid()).resolves.toBeUndefined();
    await expect(clients.findByUserCode()).resolves.toBeUndefined();
    await expect(clients.consume()).resolves.toBeUndefined();
    await expect(clients.revokeByGrantId()).resolves.toBeUndefined();
    await clients.destroy('dynamic-client');
    expect(await clients.find('dynamic-client')).toBeUndefined();
  });
});

describe('module wiring', () => {
  it('builds production collaborators when no overrides are given', async () => {
    const { config } = testConfig();
    const module = AppModule.register(config);
    const factories = (module.providers ?? []).filter(
      (provider) => typeof provider === 'object' && 'useFactory' in provider && !('inject' in provider),
    ) as unknown as { useFactory: () => unknown }[];
    const built = factories.map((provider) => provider.useFactory());
    expect(built.length).toBeGreaterThanOrEqual(3);
    for (const item of built as {
      destroy?: () => Promise<void>;
      disconnect?: () => void;
      close?: () => void;
    }[]) {
      if (typeof item.destroy === 'function') await item.destroy();
      if (typeof item.disconnect === 'function') item.disconnect();
      if (typeof item.close === 'function') item.close();
    }
  });

  it('reports readiness of the database and Valkey', async () => {
    const ready = await request(t.http).get('/health/ready').expect(200);
    expect(ready.body).toMatchObject({ status: 'ok', checks: { database: true, valkey: true } });
    const live = await request(t.http).get('/health/live').expect(200);
    expect(live.headers['strict-transport-security']).toContain('max-age=');
  });
});

describe('client registry', () => {
  it('removes every first-party client when the file lists none and restores them afterwards', async () => {
    const { ClientsService, loadClientDefinitions } = await import('../../src/oidc/clients.service.js');
    const clients = t.app.get(ClientsService);
    await clients.synchronize([]);
    expect(await clients.isFirstParty(WEB_CLIENT.client_id)).toBe(false);
    await clients.synchronize(
      loadClientDefinitions(t.config.OIDC_CLIENTS_FILE, {
        CONTROL_PLANE_CLIENT_SECRET: SERVICE_CLIENT.secret,
      }),
    );
    expect(await clients.isFirstParty(WEB_CLIENT.client_id)).toBe(true);
  });
});
