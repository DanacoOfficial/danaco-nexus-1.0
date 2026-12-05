// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/trace/trace-events.test.ts
// Responsibility:   Implements trace-events.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../config.js';
import { toSecurityEvent, toTraceEvent, TraceService } from './trace.service.js';

const NOW = new Date('2026-10-11T12:00:00Z');
type WebhookEvent = Parameters<typeof toTraceEvent>[0];

const event = (overrides: Partial<WebhookEvent> & { data?: Record<string, unknown> }): WebhookEvent => ({
  type: 'delivery.completed',
  data: {},
  ...overrides,
});

describe('toTraceEvent', () => {
  it('keeps only routing metadata: numbers and text of the allowed keys, nothing else', () => {
    const traced = toTraceEvent(
      event({
        createdAt: '2026-10-11T08:30:00Z',
        data: {
          queueId: 'q1',
          from: 'Ala@Example.PL',
          to: ['Jan@Example.PL'],
          size: 1234,
          attempt: '2',
          elapsed: true,
          nextRetry: { at: 'soon' },
          subject: 'Tajne',
          body: 'Treść',
        },
      }),
      NOW,
    );
    expect(traced).toEqual({
      at: new Date('2026-10-11T08:30:00Z'),
      event: 'delivery.completed',
      queueId: 'q1',
      messageId: null,
      sender: 'ala@example.pl',
      recipient: 'jan@example.pl',
      remoteHost: null,
      status: null,
      details: { size: 1234, attempt: '2' },
    });
  });

  it('stamps an event with the time of receipt when it has no time or an unreadable one', () => {
    expect(toTraceEvent(event({}), NOW).at).toBe(NOW);
    expect(toTraceEvent(event({ createdAt: 'yesterday-ish' }), NOW).at).toBe(NOW);
  });
});

describe('toSecurityEvent', () => {
  it('keeps the name tried, the address and the protocol, and only counters as details', () => {
    const security = toSecurityEvent(
      event({
        type: 'auth.failed',
        createdAt: '2026-10-11T08:30:00Z',
        data: {
          remoteIp: '203.0.113.9',
          accountName: 'Jan@Example.PL',
          protocol: 'imap',
          total: 5,
          code: 'EAUTH',
          attempt: { nested: true },
          password: 'nigdy',
        },
      }),
      NOW,
    );
    expect(security).toEqual({
      at: new Date('2026-10-11T08:30:00Z'),
      event: 'auth.failed',
      remoteIp: '203.0.113.9',
      account: 'jan@example.pl',
      protocol: 'imap',
      details: { total: 5, code: 'EAUTH' },
    });
  });

  it('stamps an event with the time of receipt when it has no time or an unreadable one', () => {
    expect(toSecurityEvent(event({ type: 'auth.failed' }), NOW).at).toBe(NOW);
    expect(toSecurityEvent(event({ type: 'auth.failed', createdAt: 'x' }), NOW).at).toBe(NOW);
  });
});

describe('TraceService.ingest', () => {
  const secret = 'w'.repeat(40);
  const sign = (body: Buffer) => createHmac('sha256', secret).update(body).digest('base64');
  const service = () =>
    new TraceService({ WEBHOOK_SECRET: secret } as unknown as AppConfig, () => NOW, {} as never);

  it('refuses a correctly signed body that is not JSON', async () => {
    const body = Buffer.from('this is not json');
    await expect(service().ingest(body, sign(body))).rejects.toMatchObject({
      status: 400,
      type: 'invalid-payload',
    });
  });

  it('refuses a body with a wrong signature before reading it', async () => {
    const body = Buffer.from('{"events":[]}');
    await expect(service().ingest(body, 'AAAA')).rejects.toMatchObject({
      status: 401,
      type: 'invalid-signature',
    });
    await expect(service().ingest(body, undefined)).rejects.toMatchObject({ status: 401 });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
