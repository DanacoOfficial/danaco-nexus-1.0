// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/queue/queue.test.ts
// Responsibility:   Implements queue.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { StalwartError } from '@nexus-mail/stalwart-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from '../test-support/harness.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());

beforeEach(async () => {
  h = await createHarness({ MONITOR_CERTIFICATE_TARGETS: '127.0.0.1:993,127.0.0.1:465,127.0.0.1:995' });
});
afterEach(async () => {
  await h.app.close();
});

function enqueue(
  id: string,
  createdAt: string,
  nextRetry: string | null,
  recipients: Record<string, unknown>,
) {
  h.stalwart.queue.push({
    id,
    returnPath: `sender-${id}@example.com`,
    size: 1200,
    createdAt,
    nextRetry,
    recipients,
  });
}

describe('queue', () => {
  it('lists the oldest messages first with their recipient addresses', async () => {
    enqueue('q2', '2026-09-15T09:00:00Z', null, {
      '0': { address: 'b@remote.example', status: 'scheduled' },
    });
    enqueue('q1', '2026-09-14T09:00:00Z', '2026-09-15T11:00:00Z', {
      'a@remote.example': { status: 'deferred' },
      '1': 'plain',
    });
    const list = await api().get('/v1/queue').set(h.auth).expect(200);
    expect(list.body).toEqual([
      {
        id: 'q1',
        returnPath: 'sender-q1@example.com',
        size: 1200,
        createdAt: '2026-09-14T09:00:00Z',
        nextRetry: '2026-09-15T11:00:00Z',
        recipients: ['1', 'a@remote.example'],
      },
      expect.objectContaining({ id: 'q2', recipients: ['b@remote.example'] }),
    ]);
    const limited = await api().get('/v1/queue').query({ limit: 1 }).set(h.auth).expect(200);
    expect(limited.body.map((entry: { id: string }) => entry.id)).toEqual(['q1']);
    await api().get('/v1/queue').query({ limit: 0 }).set(h.auth).expect(400);
    await api().get('/v1/queue').expect(401);
  });

  it('summarizes size, deferred messages and the age of the oldest', async () => {
    expect((await api().get('/v1/queue/summary').set(h.auth).expect(200)).body).toEqual({
      total: 0,
      deferred: 0,
      oldestAgeSeconds: null,
    });
    enqueue('q1', '2026-09-15T09:00:00Z', '2026-09-15T11:00:00Z', {});
    enqueue('q2', '2026-09-15T09:30:00Z', null, {});
    enqueue('q3', 'not a date', null, {});
    expect((await api().get('/v1/queue/summary').set(h.auth).expect(200)).body).toEqual({
      total: 3,
      deferred: 1,
      oldestAgeSeconds: 3600,
    });
  });

  it('cancels a message, records who did it and accepts a message that is already gone', async () => {
    enqueue('q1', '2026-09-15T09:00:00Z', null, {});
    await api().delete('/v1/queue/q1').set(h.auth).set('x-nexus-actor', 'admin-1').expect(204);
    expect(h.stalwart.queue).toHaveLength(0);
    await api().delete('/v1/queue/q1').set(h.auth).expect(204);
    await api().delete('/v1/queue/bad id!').set(h.auth).expect(400);
    const audit = await h.pool.query<{ actor: string; action: string; target: string }>(
      "SELECT actor, action, target FROM audit_log WHERE action = 'queue.cancel' ORDER BY id",
    );
    expect(audit.rows[0]).toEqual({ actor: 'admin-1', action: 'queue.cancel', target: 'q1' });
  });

  it('answers 502 while the mail server is unreachable', async () => {
    h.stalwart.failNext = new StalwartError('down', 'network', 503, true);
    const response = await api().get('/v1/queue').set(h.auth).expect(502);
    expect(response.body.title).toBe('Mail server unavailable');
  });
});

describe('monitoring', () => {
  it('reports the mail server, queue, certificates and the last report collection', async () => {
    enqueue('q1', '2026-09-15T09:00:00Z', null, {});
    h.certificates.set('127.0.0.1:993', new Date('2026-12-14T10:00:00Z'));
    h.certificates.set('127.0.0.1:465', new Error('connection refused'));
    const { body } = await api().get('/v1/monitoring').set(h.auth).expect(200);
    expect(body).toMatchObject({
      checkedAt: '2026-09-15T10:00:00.000Z',
      database: 'ok',
      mailServer: { ok: true },
      queue: { total: 1, deferred: 0, oldestAgeSeconds: 3600 },
      reports: { lastCollectedAt: null, failedMailboxes: null },
    });
    expect(body.certificates).toEqual([
      { target: '127.0.0.1:993', notAfter: '2026-12-14T10:00:00.000Z', daysLeft: 90, error: false },
      { target: '127.0.0.1:465', notAfter: null, daysLeft: null, error: true },
      { target: '127.0.0.1:995', notAfter: null, daysLeft: null, error: true },
    ]);
    await api().get('/v1/monitoring').expect(401);
  });

  it('keeps answering when the mail server is down', async () => {
    h.stalwart.failNext = new StalwartError('down', 'network', 503, true);
    const { body } = await api().get('/v1/monitoring').set(h.auth).expect(200);
    expect(body.mailServer).toEqual({ ok: false, latencyMs: null });
    expect(body.queue).toEqual({ total: 0, deferred: 0, oldestAgeSeconds: null });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
