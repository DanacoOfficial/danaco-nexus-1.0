// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/push-service-edge-cases.test.ts
// Responsibility:   Implements push-service-edge-cases.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import type { PushAdapter, PushNotice, PushOutcome, PushRuntime } from './adapter.js';

class StubAdapter implements PushAdapter {
  readonly platform = 'android';
  readonly sent: PushNotice[] = [];
  outcome: PushOutcome | Error = 'sent';
  send(_token: string, notice: PushNotice): Promise<PushOutcome> {
    this.sent.push(notice);
    return this.outcome instanceof Error ? Promise.reject(this.outcome) : Promise.resolve(this.outcome);
  }
}

let h: Harness;
let android: StubAdapter;
let push: PushRuntime;

async function start(overrides: Record<string, string> = {}, disabled: PushRuntime['disabled'] = []) {
  android = new StubAdapter();
  push = { adapters: { android }, disabled };
  h = await createHarness({ PUSH_MIN_INTERVAL_SECONDS: '10', ...overrides }, {}, push);
}

afterEach(async () => {
  await h.app.close();
  vi.restoreAllMocks();
});

const api = () => request(h.app.getHttpServer());
const as = { authorization: `Bearer ${userToken('konto-ewa')}` };
const stateChange = (types: Record<string, string> = { EmailDelivery: 's2' }) => ({
  '@type': 'StateChange',
  changed: { 'konto-1': types },
});

async function register(): Promise<string> {
  const response = await api()
    .post('/v1/me/push-devices')
    .set(as)
    .send({ platform: 'android', token: 'fcm-registration-token-0001', deviceClientId: 'telefon-1' })
    .expect(201);
  return new URL((response.body as { endpoint: string }).endpoint).pathname;
}

const later = (seconds: number) => {
  h.now.value = new Date(h.now.value.getTime() + seconds * 1000);
};

describe('start-up of the push gateway', () => {
  it('logs the reason for every platform that has no credentials', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    await start({}, [
      { platform: 'ios', reason: 'no PUSH_APNS_KEY_PATH, PUSH_APNS_KEY_ID or PUSH_APNS_TEAM_ID' },
    ]);
    expect(warn).toHaveBeenCalledWith(
      'push-disabled platform=ios reason="no PUSH_APNS_KEY_PATH, PUSH_APNS_KEY_ID or PUSH_APNS_TEAM_ID"',
    );
  });
});

describe('push addresses', () => {
  it('answers 404 for an identifier that is not one this service issues', async () => {
    await start();
    await api().post('/v1/push/receive/not-an-identifier.secret').send(stateChange()).expect(404);
    await api()
      .post('/v1/push/receive/ZZZZZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZZZZZZZZZ.secret')
      .send(stateChange())
      .expect(404);
    expect(android.sent).toEqual([]);
  });
});

describe('notifications held back and delivered later', () => {
  it('does not downgrade a waiting mail notification when a calendar change arrives later', async () => {
    await start();
    const address = await register();
    await api().post(address).send(stateChange()).expect(204);
    later(2);
    await api().post(address).send(stateChange()).expect(204);
    later(20);
    await api()
      .post(address)
      .send(stateChange({ CalendarEvent: 's3' }))
      .expect(204);
    expect(android.sent.map((notice) => notice.kind)).toEqual(['mail', 'mail']);
  });

  it('announces held changes of a device without a recorded kind as a plain change', async () => {
    await start();
    const address = await register();
    await api().post(address).send(stateChange()).expect(204);
    later(2);
    await api().post(address).send(stateChange()).expect(204);
    await h.pool.query('UPDATE push_devices SET pending_kind = NULL');
    later(20);
    await api().post('/v1/push/maintenance/flush').set(h.auth).expect(200, { due: 1 });
    expect(android.sent.map((notice) => notice.kind)).toEqual(['mail', 'change']);
  });

  it('does not count a held delivery that fails once more', async () => {
    await start();
    const address = await register();
    await api().post(address).send(stateChange()).expect(204);
    later(2);
    await api().post(address).send(stateChange()).expect(204);
    later(20);
    android.outcome = 'failed';
    await api().post('/v1/push/maintenance/flush').set(h.auth).expect(200, { due: 1 });
    android.outcome = 'sent';
    await api().post('/v1/push/maintenance/flush').set(h.auth).expect(200, { due: 1 });
    expect(android.sent.map((notice) => notice.count)).toEqual([1, 1, 1]);
    await api().post('/v1/push/maintenance/flush').set(h.auth).expect(200, { due: 0 });
  });
});

describe('failures of the platform adapter', () => {
  it('treats an adapter that throws as a failed delivery and counts the change', async () => {
    await start();
    const address = await register();
    android.outcome = new Error('socket hang up');
    await api().post(address).send(stateChange()).expect(204);
    android.outcome = 'sent';
    await api().post(address).send(stateChange()).expect(204);
    expect(android.sent.map((notice) => notice.count)).toEqual([1, 2]);
  });

  it('drops a notification for a platform that lost its adapter and says so only once', async () => {
    await start();
    const address = await register();
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    delete push.adapters.android;
    await api().post(address).send(stateChange()).expect(204);
    later(20);
    await api().post(address).send(stateChange()).expect(204);
    expect(android.sent).toEqual([]);
    expect(warn.mock.calls.filter(([text]) => String(text).startsWith('push-skipped'))).toEqual([
      ['push-skipped platform=android reason=sending-disabled'],
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
