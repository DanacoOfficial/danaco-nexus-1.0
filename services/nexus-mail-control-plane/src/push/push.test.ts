// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/push.test.ts
// Responsibility:   Implements push.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { importSPKI, jwtVerify } from 'jose';
import { generateKeyPairSync } from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, logoutToken, userToken } from '../test-support/harness.js';
import type { HttpPost, PushAdapter, PushNotice, PushOutcome, PushRuntime } from './adapter.js';
import { ApnsAdapter } from './apns.adapter.js';
import { FcmAdapter, parseServiceAccount } from './fcm.adapter.js';
import { pushRuntime } from './runtime.js';

class FakeAdapter implements PushAdapter {
  readonly sent: { token: string; notice: PushNotice }[] = [];
  outcome: PushOutcome = 'sent';
  constructor(readonly platform: 'android' | 'ios') {}
  send(token: string, notice: PushNotice): Promise<PushOutcome> {
    this.sent.push({ token, notice });
    return Promise.resolve(this.outcome);
  }
}

let h: Harness;
let android: FakeAdapter;
let ios: FakeAdapter;

async function start(
  overrides: Record<string, string> = {},
  enabled: ('android' | 'ios')[] = ['android', 'ios'],
) {
  android = new FakeAdapter('android');
  ios = new FakeAdapter('ios');
  const push: PushRuntime = {
    adapters: {
      ...(enabled.includes('android') ? { android } : {}),
      ...(enabled.includes('ios') ? { ios } : {}),
    },
    disabled: [],
  };
  h = await createHarness(overrides, {}, push);
}
afterEach(async () => {
  await h.app.close();
});

const api = () => request(h.app.getHttpServer());
const as = (subject: string, sessionId?: string) => ({
  authorization: `Bearer ${userToken(subject, 'nexus.mail', sessionId)}`,
});
const TOKEN = 'fcm-registration-token-0001';
const device = (extra: Record<string, unknown> = {}) => ({
  platform: 'android',
  token: TOKEN,
  deviceClientId: 'telefon-1',
  ...extra,
});
const register = async (subject = 'konto-ewa', body: Record<string, unknown> = device(), sid?: string) =>
  (await api().post('/v1/me/push-devices').set(as(subject, sid)).send(body).expect(201)).body as {
    id: string;
    endpoint: string;
  };
const pathOf = (endpoint: string) => new URL(endpoint).pathname;
const stateChange = (types: Record<string, string> = { EmailDelivery: 's2' }) => ({
  '@type': 'StateChange',
  changed: { 'konto-1': types },
});

describe('registration of a device', () => {
  it('returns the id and the address the mail server pushes to, and keeps only a hash of its secret', async () => {
    await start();
    const { id, endpoint } = await register();
    expect(endpoint).toMatch(
      new RegExp(`^https://mail\\.example\\.com/v1/push/receive/${id}\\.[A-Za-z0-9_-]{43}$`),
    );
    const stored = await h.pool.query<{ secret_hash: string }>('SELECT secret_hash FROM push_devices');
    expect(stored.rows[0]?.secret_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(endpoint).not.toContain(stored.rows[0]?.secret_hash ?? 'x');
  });

  it('uses the public address of the configuration when there is one', async () => {
    await start({ PUSH_PUBLIC_URL: 'https://poczta.example.org/' });
    expect((await register()).endpoint).toMatch(/^https:\/\/poczta\.example\.org\/v1\/push\/receive\//);
  });

  it('keeps the id of a device that registers again and issues a new address', async () => {
    await start();
    const first = await register();
    const second = await register('konto-ewa', device({ token: 'fcm-registration-token-0002' }));
    expect(second.id).toBe(first.id);
    expect(second.endpoint).not.toBe(first.endpoint);
    await api().post(pathOf(first.endpoint)).send(stateChange()).expect(404);
    expect((await h.pool.query('SELECT token FROM push_devices')).rows).toEqual([
      { token: 'fcm-registration-token-0002' },
    ]);
  });

  it('moves a token to the person who registered it last', async () => {
    await start();
    await register('konto-ewa');
    await register('konto-adam');
    expect((await h.pool.query('SELECT owner_subject FROM push_devices')).rows).toEqual([
      { owner_subject: 'konto-adam' },
    ]);
  });

  it('refuses a body that does not fit and a missing credential', async () => {
    await start();
    await api().post('/v1/me/push-devices').set(as('konto-ewa')).send({ platform: 'windows' }).expect(400);
    await api().post('/v1/me/push-devices').send(device()).expect(401);
  });

  it('limits the devices of one person', async () => {
    await start({ PUSH_MAX_DEVICES: '2' });
    await register('konto-ewa', device({ deviceClientId: 'a', token: 'fcm-registration-token-000a' }));
    await register('konto-ewa', device({ deviceClientId: 'b', token: 'fcm-registration-token-000b' }));
    const refused = await api()
      .post('/v1/me/push-devices')
      .set(as('konto-ewa'))
      .send(device({ deviceClientId: 'c', token: 'fcm-registration-token-000c' }))
      .expect(409);
    expect(refused.body.type).toContain('push-device-limit');
    await register('konto-ewa', device({ deviceClientId: 'a', token: 'fcm-registration-token-00aa' }));
  });

  it('answers 503 for a platform without credentials, and still serves the other one', async () => {
    await start({}, ['ios']);
    const refused = await api().post('/v1/me/push-devices').set(as('konto-ewa')).send(device()).expect(503);
    expect(refused.body.type).toContain('push-not-configured');
    await register('konto-ewa', {
      platform: 'ios',
      token: 'apns-device-token-0001',
      deviceClientId: 'iphone',
    });
  });
});

describe('verification and removal', () => {
  it('hands the verification code of the mail server back to the device that registered', async () => {
    await start();
    const { id, endpoint } = await register();
    await api().get(`/v1/me/push-devices/${id}/verification`).set(as('konto-ewa')).expect(404);
    await api()
      .post(pathOf(endpoint))
      .send({ '@type': 'PushVerification', pushSubscriptionId: 'p1', verificationCode: 'kod-123' })
      .expect(204);
    const answer = await api().get(`/v1/me/push-devices/${id}/verification`).set(as('konto-ewa')).expect(200);
    expect(answer.body).toEqual({ code: 'kod-123' });
    expect(android.sent).toEqual([]);
  });

  it('shows a device only to its owner', async () => {
    await start();
    const { id } = await register();
    await api().get(`/v1/me/push-devices/${id}/verification`).set(as('konto-adam')).expect(404);
    await api().delete(`/v1/me/push-devices/${id}`).set(as('konto-adam')).expect(404);
    await api().get('/v1/me/push-devices/nie-uuid/verification').set(as('konto-ewa')).expect(400);
  });

  it('removes the device, after which its address is dead', async () => {
    await start();
    const { id, endpoint } = await register();
    await api().delete(`/v1/me/push-devices/${id}`).set(as('konto-ewa')).expect(204);
    await api().delete(`/v1/me/push-devices/${id}`).set(as('konto-ewa')).expect(404);
    await api().post(pathOf(endpoint)).send(stateChange()).expect(404);
  });
});

describe('receiving the push of the mail server', () => {
  it('sends a notice without any content for a state change of mail', async () => {
    await start();
    const { endpoint } = await register();
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    expect(android.sent).toEqual([{ token: TOKEN, notice: { kind: 'mail', count: 1, locale: 'pl' } }]);
    expect(JSON.stringify(android.sent)).not.toContain('konto-1');
  });

  it('tells a calendar change from other changes', async () => {
    await start({ PUSH_MIN_INTERVAL_SECONDS: '0' });
    const { endpoint } = await register();
    await api()
      .post(pathOf(endpoint))
      .send(stateChange({ CalendarEvent: 's' }))
      .expect(204);
    await api()
      .post(pathOf(endpoint))
      .send(stateChange({ Mailbox: 's' }))
      .expect(204);
    expect(android.sent.map((entry) => entry.notice.kind)).toEqual(['calendar', 'change']);
  });

  it('uses the language the device asked for and the platform adapter of the device', async () => {
    await start();
    const { endpoint } = await register('konto-ewa', {
      platform: 'ios',
      token: 'apns-device-token-0001',
      deviceClientId: 'iphone',
      locale: 'en',
    });
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    expect(ios.sent).toEqual([
      { token: 'apns-device-token-0001', notice: { kind: 'mail', count: 1, locale: 'en' } },
    ]);
    expect(android.sent).toEqual([]);
  });

  it('counts the changes that arrive within the minimum interval into the next notice', async () => {
    await start({ PUSH_MIN_INTERVAL_SECONDS: '10' });
    const { endpoint } = await register();
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    h.now.value = new Date(h.now.value.getTime() + 2000);
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    expect(android.sent).toHaveLength(1);
    h.now.value = new Date(h.now.value.getTime() + 20_000);
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    expect(android.sent.map((entry) => entry.notice.count)).toEqual([1, 3]);
  });

  it('announces new mail only for a delivery, not for a change of a message already there', async () => {
    await start({ PUSH_MIN_INTERVAL_SECONDS: '0' });
    const { endpoint } = await register();
    await api()
      .post(pathOf(endpoint))
      .send(stateChange({ Email: 's1' }))
      .expect(204);
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    expect(android.sent.map((entry) => entry.notice.kind)).toEqual(['change', 'mail']);
  });

  it('sends the changes held back by the interval when the scheduled job runs after it', async () => {
    await start({ PUSH_MIN_INTERVAL_SECONDS: '10' });
    const { endpoint } = await register();
    const flush = () => api().post('/v1/push/maintenance/flush').set(h.auth);
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    await flush().expect(200, { due: 0 });
    h.now.value = new Date(h.now.value.getTime() + 11_000);
    await flush().expect(200, { due: 1 });
    expect(android.sent.map((entry) => entry.notice)).toEqual([
      { kind: 'mail', count: 1, locale: 'pl' },
      { kind: 'mail', count: 1, locale: 'pl' },
    ]);
    await flush().expect(200, { due: 0 });
  });

  it('removes a device whose token the platform rejects', async () => {
    await start();
    const { endpoint } = await register();
    android.outcome = 'invalid-token';
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    expect((await h.pool.query('SELECT 1 FROM push_devices')).rows).toHaveLength(0);
  });

  it('keeps the device and the count when sending fails', async () => {
    await start();
    const { endpoint } = await register();
    android.outcome = 'failed';
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    android.outcome = 'sent';
    await api().post(pathOf(endpoint)).send(stateChange()).expect(204);
    expect(android.sent.map((entry) => entry.notice.count)).toEqual([1, 2]);
  });

  it('answers 404 to an address that was not issued and ignores messages it does not know', async () => {
    await start();
    const { id, endpoint } = await register();
    await api().post(`/v1/push/receive/${id}.zly-sekret`).send(stateChange()).expect(404);
    await api().post('/v1/push/receive/bez-kropki').send(stateChange()).expect(404);
    await api().post(pathOf(endpoint)).send({ '@type': 'Inne' }).expect(204);
    await api().post(pathOf(endpoint)).send({ '@type': 'StateChange', changed: 'x' }).expect(204);
    expect(android.sent).toEqual([]);
  });
});

describe('sign-out at Nexus Home', () => {
  it('removes the devices of the session that ended and keeps the other sessions', async () => {
    await start();
    await register(
      'konto-ewa',
      device({ deviceClientId: 'a', token: 'fcm-registration-token-000a' }),
      'sesja-a',
    );
    await register(
      'konto-ewa',
      device({ deviceClientId: 'b', token: 'fcm-registration-token-000b' }),
      'sesja-b',
    );
    await api()
      .post('/v1/auth/backchannel-logout')
      .type('form')
      .send({ logout_token: logoutToken(null, 'j1', h.now.value, 'sesja-a') })
      .expect(200);
    expect((await h.pool.query('SELECT device_client_id FROM push_devices')).rows).toEqual([
      { device_client_id: 'b' },
    ]);
  });

  it('removes the devices of an account that signed out everywhere', async () => {
    await start();
    await register('konto-ewa');
    await register('konto-adam', device({ deviceClientId: 'x', token: 'fcm-registration-token-000x' }));
    h.now.value = new Date(h.now.value.getTime() + 60_000);
    await api()
      .post('/v1/auth/backchannel-logout')
      .type('form')
      .send({ logout_token: logoutToken('konto-ewa', 'j2', h.now.value) })
      .expect(200);
    expect((await h.pool.query('SELECT owner_subject FROM push_devices')).rows).toEqual([
      { owner_subject: 'konto-adam' },
    ]);
  });
});

describe('adapters', () => {
  interface Call {
    url: string;
    headers: Record<string, string>;
    body: string;
  }
  const recorder = (answers: { status: number; body: string }[]) => {
    const calls: Call[] = [];
    const post: HttpPost = (url, headers, body) => {
      calls.push({ url, headers, body });
      return Promise.resolve(answers.shift() ?? { status: 500, body: '' });
    };
    return { calls, post };
  };
  const NOTICE: PushNotice = { kind: 'mail', count: 3, locale: 'pl' };

  it('FCM exchanges a signed assertion for a token once and sends a message with fixed text', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const account = parseServiceAccount(
      JSON.stringify({
        project_id: 'nexus-mail',
        client_email: 'push@nexus-mail.iam.example',
        private_key: privateKey,
      }),
    );
    const { calls, post } = recorder([
      { status: 200, body: JSON.stringify({ access_token: 'ya29.token', expires_in: 3600 }) },
      { status: 200, body: '{}' },
      { status: 200, body: '{}' },
    ]);
    const now = new Date('2026-10-11T10:00:00Z');
    const adapter = new FcmAdapter(account, post, () => now);
    expect(await adapter.send('device-token', NOTICE)).toBe('sent');
    expect(await adapter.send('device-token', NOTICE)).toBe('sent');

    expect(calls).toHaveLength(3);
    const assertion = new URLSearchParams(calls[0]?.body).get('assertion') ?? '';
    // Checked at the time of the adapter's clock: the assertion lives an hour from then, whatever the day of the run.
    const verified = await jwtVerify(assertion, await importSPKI(publicKey, 'RS256'), {
      audience: 'https://oauth2.googleapis.com/token',
      currentDate: now,
    });
    expect(verified.payload).toMatchObject({
      iss: 'push@nexus-mail.iam.example',
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
    });
    expect(calls[1]?.url).toBe('https://fcm.googleapis.com/v1/projects/nexus-mail/messages:send');
    expect(calls[1]?.headers['authorization']).toBe('Bearer ya29.token');
    expect(JSON.parse(calls[1]?.body ?? '')).toEqual({
      message: {
        token: 'device-token',
        notification: { title: 'Nexus Mail', body: 'Nowa wiadomość' },
        data: { kind: 'mail', count: '3' },
        android: {
          priority: 'HIGH',
          collapse_key: 'mail',
          ttl: '3600s',
          notification: { channel_id: 'mail' },
        },
      },
    });
  });

  it('FCM tells a dead token from a failure and does not send without an access token', async () => {
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const account = parseServiceAccount(
      JSON.stringify({ project_id: 'p', client_email: 'a@b.example', private_key: privateKey }),
    );
    const token = { status: 200, body: JSON.stringify({ access_token: 't', expires_in: 3600 }) };
    const dead = recorder([token, { status: 404, body: '{"error":{"status":"NOT_FOUND"}}' }]);
    expect(await new FcmAdapter(account, dead.post).send('x', NOTICE)).toBe('invalid-token');
    const unregistered = recorder([
      token,
      { status: 400, body: '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}' },
    ]);
    expect(await new FcmAdapter(account, unregistered.post).send('x', NOTICE)).toBe('invalid-token');
    const broken = recorder([token, { status: 503, body: '' }]);
    expect(await new FcmAdapter(account, broken.post).send('x', NOTICE)).toBe('failed');
    const denied = recorder([{ status: 401, body: '' }]);
    expect(await new FcmAdapter(account, denied.post).send('x', NOTICE)).toBe('failed');
    expect(denied.calls).toHaveLength(1);
  });

  it('APNs signs a provider token with the key of the team and sends an alert with fixed text', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const { calls, post } = recorder([
      { status: 200, body: '' },
      { status: 200, body: '' },
    ]);
    const adapter = new ApnsAdapter(
      {
        pem: privateKey,
        keyId: 'ABC123DEFG',
        teamId: 'TEAM123456',
        topic: 'pl.danaco-core.nexus-mail',
        environment: 'sandbox',
      },
      post,
      () => new Date('2026-10-11T10:00:00Z'),
    );
    expect(await adapter.send('abcdef', { kind: 'mail', count: 2, locale: 'en' })).toBe('sent');
    expect(await adapter.send('abcdef', NOTICE)).toBe('sent');

    expect(calls[0]?.url).toBe('https://api.sandbox.push.apple.com/3/device/abcdef');
    expect(calls[0]?.headers).toMatchObject({
      'apns-topic': 'pl.danaco-core.nexus-mail',
      'apns-push-type': 'alert',
      'apns-collapse-id': 'mail',
    });
    const bearer = (calls[0]?.headers['authorization'] ?? '').replace(/^bearer /, '');
    const verified = await jwtVerify(bearer, await importSPKI(publicKey, 'ES256'), { issuer: 'TEAM123456' });
    expect(verified.protectedHeader.kid).toBe('ABC123DEFG');
    expect(JSON.parse(calls[0]?.body ?? '')).toEqual({
      aps: { alert: { title: 'Nexus Mail', body: 'New message' } },
      kind: 'mail',
      count: 2,
    });
    expect(calls[1]?.headers['authorization']).toBe(calls[0]?.headers['authorization']);
  });

  it('APNs tells a dead token from a failure and renews the provider token after a refusal', async () => {
    const { privateKey } = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    let now = new Date('2026-10-11T10:00:00Z');
    const { calls, post } = recorder([
      { status: 410, body: '{"reason":"Unregistered"}' },
      { status: 400, body: '{"reason":"BadDeviceToken"}' },
      { status: 403, body: '{"reason":"ExpiredProviderToken"}' },
      { status: 200, body: '' },
    ]);
    const adapter = new ApnsAdapter(
      { pem: privateKey, keyId: 'ABC123DEFG', teamId: 'TEAM123456', topic: 't', environment: 'production' },
      post,
      () => now,
    );
    expect(await adapter.send('a', NOTICE)).toBe('invalid-token');
    expect(await adapter.send('a', NOTICE)).toBe('invalid-token');
    expect(await adapter.send('a', NOTICE)).toBe('failed');
    now = new Date(now.getTime() + 1000);
    expect(await adapter.send('a', NOTICE)).toBe('sent');
    expect(calls[3]?.headers['authorization']).not.toBe(calls[2]?.headers['authorization']);
    expect(calls[0]?.url.startsWith('https://api.push.apple.com/3/device/')).toBe(true);
  });

  it('turns a platform off, with the reason, when its credentials are missing or unreadable', () => {
    const none = pushRuntime({
      PUSH_FCM_SERVICE_ACCOUNT_PATH: undefined,
      PUSH_APNS_KEY_PATH: undefined,
      PUSH_APNS_KEY_ID: undefined,
      PUSH_APNS_TEAM_ID: undefined,
      PUSH_APNS_TOPIC: 't',
      PUSH_APNS_ENVIRONMENT: 'production',
    });
    expect(none.adapters).toEqual({});
    expect(none.disabled.map((entry) => entry.platform)).toEqual(['android', 'ios']);

    const unreadable = pushRuntime(
      {
        PUSH_FCM_SERVICE_ACCOUNT_PATH: '/run/secrets/fcm.json',
        PUSH_APNS_KEY_PATH: '/run/secrets/apns.p8',
        PUSH_APNS_KEY_ID: 'ABC123DEFG',
        PUSH_APNS_TEAM_ID: 'TEAM123456',
        PUSH_APNS_TOPIC: 't',
        PUSH_APNS_ENVIRONMENT: 'production',
      },
      {
        read: () => {
          throw new Error('ENOENT');
        },
      },
    );
    expect(unreadable.adapters).toEqual({});
    expect(unreadable.disabled).toHaveLength(2);

    const empty = pushRuntime(
      {
        PUSH_FCM_SERVICE_ACCOUNT_PATH: '/run/secrets/fcm.json',
        PUSH_APNS_KEY_PATH: '/run/secrets/apns.p8',
        PUSH_APNS_KEY_ID: 'ABC123DEFG',
        PUSH_APNS_TEAM_ID: 'TEAM123456',
        PUSH_APNS_TOPIC: 't',
        PUSH_APNS_ENVIRONMENT: 'production',
      },
      { read: () => '\n' },
    );
    expect(empty.adapters).toEqual({});
    expect(empty.disabled).toHaveLength(2);

    const { privateKey } = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const ready = pushRuntime(
      {
        PUSH_FCM_SERVICE_ACCOUNT_PATH: undefined,
        PUSH_APNS_KEY_PATH: '/run/secrets/apns.p8',
        PUSH_APNS_KEY_ID: 'ABC123DEFG',
        PUSH_APNS_TEAM_ID: 'TEAM123456',
        PUSH_APNS_TOPIC: 't',
        PUSH_APNS_ENVIRONMENT: 'production',
      },
      { read: () => privateKey },
    );
    expect(Object.keys(ready.adapters)).toEqual(['ios']);
    expect(ready.disabled.map((entry) => entry.platform)).toEqual(['android']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
