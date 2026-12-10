// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/trace/trace.test.ts
// Responsibility:   Implements trace.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, WEBHOOK_SECRET } from '../test-support/harness.js';
import { toTraceEvent, verifyWebhookSignature } from './trace.service.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());

beforeEach(async () => {
  h = await createHarness();
});
afterEach(async () => {
  await h.app.close();
});

function sign(body: string, secret = WEBHOOK_SECRET): string {
  return createHmac('sha256', secret).update(body).digest('base64');
}

const payload = JSON.stringify({
  events: [
    {
      id: 1,
      createdAt: '2026-09-15T09:00:00Z',
      type: 'delivery.delivered',
      data: {
        queueId: 77,
        messageId: '<m1@example.com>',
        from: 'Jan@Example.com',
        to: ['anna@example.net'],
        hostname: 'mx.example.net',
        code: 250,
        size: 2048,
        subject: 'must never be stored',
      },
    },
    { type: 'auth.success', data: { accountName: 'jan' } },
    {
      createdAt: 'garbage',
      type: 'queue.queued',
      data: { messageId: '<m1@example.com>', from: 'jan@example.com' },
    },
  ],
});

function ingest(body = payload, signature = sign(body)) {
  return api()
    .post('/internal/webhooks/stalwart')
    .set('content-type', 'application/json')
    .set('x-signature', signature)
    .send(body);
}

describe('message trace', () => {
  it('accepts a webhook batch above the 8 MB limit of the JSON API', async () => {
    // A burst of mail gives Stalwart batches of many megabytes (10 000 messages in the performance run).
    const events = Array.from({ length: 40_000 }, (_, index) => ({
      type: 'auth.success',
      data: { accountName: `user-${String(index)}`, padding: 'x'.repeat(200) },
    }));
    const large = JSON.stringify({ events });
    expect(large.length).toBeGreaterThan(8 * 1024 * 1024);
    expect((await ingest(large).expect(200)).body).toEqual({ accepted: 0 });
  });

  it('stores every event of a batch larger than one insert statement', async () => {
    const events = Array.from({ length: 1_201 }, (_, index) => ({
      createdAt: '2026-09-15T09:00:00Z',
      type: 'delivery.delivered',
      data: { queueId: index, messageId: `<m${String(index)}@example.com>`, from: 'jan@example.com' },
    }));
    const batch = JSON.stringify({ events });
    expect((await ingest(batch).expect(200)).body).toEqual({ accepted: 1_201 });
    const rows = await h.pool.query('SELECT count(*) AS n FROM message_trace');
    expect(Number(rows.rows[0].n)).toBe(1_201);
  });

  it('stores routing metadata of traced events only', async () => {
    const response = await ingest().expect(200);
    expect(response.body).toEqual({ accepted: 2 });
    const rows = await h.pool.query('SELECT * FROM message_trace ORDER BY id');
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows[0]).toMatchObject({
      event: 'delivery.delivered',
      queue_id: '77',
      message_id: '<m1@example.com>',
      sender: 'jan@example.com',
      recipient: 'anna@example.net',
      remote_host: 'mx.example.net',
      status: '250',
      details: { size: 2048 },
    });
    expect(JSON.stringify(rows.rows)).not.toContain('must never be stored');
    // An unparseable timestamp falls back to the receive time.
    expect(new Date(rows.rows[1]!['at'] as string).toISOString()).toBe('2026-09-15T10:00:00.000Z');
  });

  it('keeps antivirus milter failures in the trace, since mail then passes unscanned (D19)', async () => {
    const body = JSON.stringify({
      events: [{ type: 'milter.io-error', data: { queueId: 78, hostname: 'clamd', details: 'refused' } }],
    });
    expect((await ingest(body).expect(200)).body).toEqual({ accepted: 1 });
    const rows = await h.pool.query("SELECT * FROM message_trace WHERE event = 'milter.io-error'");
    expect(rows.rows[0]).toMatchObject({ queue_id: '78', remote_host: 'clamd' });
  });

  it('keeps sign-in failures and bans in the security log, without secrets, and serves them to services only', async () => {
    const body = JSON.stringify({
      events: [
        {
          createdAt: '2026-09-15T09:30:00Z',
          type: 'auth.failed',
          data: { accountName: 'Jan@Example.com', remoteIp: '203.0.113.9', protocol: 'imap', password: 'never-stored' },
        },
        { createdAt: '2026-09-15T09:31:00Z', type: 'security.authentication-ban', data: { remoteIp: '203.0.113.9' } },
        { type: 'auth.success', data: { accountName: 'jan' } },
      ],
    });
    expect((await ingest(body, sign(body)).expect(200)).body).toEqual({ accepted: 2 });
    const rows = await h.pool.query('SELECT * FROM security_events ORDER BY id');
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows[0]).toMatchObject({
      event: 'auth.failed',
      remote_ip: '203.0.113.9',
      account: 'jan@example.com',
      protocol: 'imap',
    });
    expect(JSON.stringify(rows.rows)).not.toContain('never-stored');
    const query = { from: '2026-09-15T00:00:00Z', to: '2026-09-16T00:00:00Z' };
    const listed = await api().get('/v1/security-events').query(query).set(h.auth).expect(200);
    expect(listed.body.map((event: { event: string }) => event.event)).toEqual([
      'security.authentication-ban',
      'auth.failed',
    ]);
    await api().get('/v1/security-events').query(query).expect(401);
    await api()
      .get('/v1/security-events')
      .query({ from: '2026-01-01T00:00:00Z', to: '2026-09-16T00:00:00Z' })
      .set(h.auth)
      .expect(400);
  });

  it('rejects unsigned, wrongly signed and malformed webhooks', async () => {
    await api()
      .post('/internal/webhooks/stalwart')
      .set('content-type', 'application/json')
      .send(payload)
      .expect(401);
    await ingest(payload, sign(payload, 'x'.repeat(40))).expect(401);
    await ingest(payload, 'short').expect(401);
    await ingest('{not json', sign('{not json')).expect(400);
    await api().post('/internal/webhooks/stalwart').set('content-type', 'text/plain').send('x').expect(400);
    const wrongShape = JSON.stringify({ events: [{ type: '' }] });
    await ingest(wrongShape, sign(wrongShape)).expect(400);
  });

  it('searches by message id or address inside the retention window and audits the search', async () => {
    await ingest().expect(200);
    const auth = { ...h.auth, 'x-nexus-actor': 'admin@example.com' };
    const byId = await api()
      .get('/v1/trace')
      .query({ messageId: '<m1@example.com>', from: '2026-09-15T00:00:00Z', to: '2026-09-16T00:00:00Z' })
      .set(auth)
      .expect(200);
    expect(byId.body.map((event: { event: string }) => event.event)).toEqual([
      'queue.queued',
      'delivery.delivered',
    ]);
    const byAddress = await api()
      .get('/v1/trace')
      .query({
        address: 'ANNA@example.net',
        from: '2026-09-15T00:00:00Z',
        to: '2026-09-16T00:00:00Z',
        limit: '1',
      })
      .set(auth)
      .expect(200);
    expect(byAddress.body).toHaveLength(1);
    await api()
      .get('/v1/trace')
      .query({ from: '2026-09-15T00:00:00Z', to: '2026-09-16T00:00:00Z' })
      .set(auth)
      .expect(400);
    await api()
      .get('/v1/trace')
      .query({ address: 'a@example.com', from: '2026-01-01T00:00:00Z', to: '2026-09-16T00:00:00Z' })
      .set(auth)
      .expect(400);
    const audit = await h.pool.query<{ action: string; target: string }>(
      "SELECT action, target FROM audit_log WHERE action = 'trace.search' ORDER BY id",
    );
    expect(audit.rows).toEqual([
      { action: 'trace.search', target: '<m1@example.com>' },
      { action: 'trace.search', target: 'anna@example.net' },
    ]);
  });

  it('purges events past the retention period', async () => {
    await ingest().expect(200);
    const trace = h.app.get((await import('./trace.service.js')).TraceService);
    expect(await trace.purge()).toBe(0);
    h.now.value = new Date('2026-11-01T00:00:00Z');
    expect(await trace.purge()).toBe(2);
  });

  it('runs the purge as a periodic job behind the service token', async () => {
    await ingest().expect(200);
    await api().post('/v1/trace/maintenance/purge').expect(401);
    h.now.value = new Date('2026-11-01T00:00:00Z');
    const job = await api().post('/v1/trace/maintenance/purge').set(h.auth).expect(200);
    expect(job.body).toEqual({ deleted: 2 });
  });
});

describe('trace helpers', () => {
  it('verifies signatures in constant time and rejects missing ones', () => {
    const body = Buffer.from('{}');
    expect(verifyWebhookSignature(body, undefined, WEBHOOK_SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, sign('{}'), WEBHOOK_SECRET)).toBe(true);
  });

  it('keeps unknown fields empty', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    expect(toTraceEvent({ type: 'smtp.rejected', data: { from: '', to: [1] } }, now)).toEqual({
      at: now,
      event: 'smtp.rejected',
      queueId: null,
      messageId: null,
      sender: null,
      recipient: null,
      remoteHost: null,
      status: null,
      details: {},
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
