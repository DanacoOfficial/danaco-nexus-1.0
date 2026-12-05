// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/control-plane.test.ts
// Responsibility:   Implements control-plane.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../services/nexus-mail-control-plane/src/bootstrap.js';
import { migrate, type SqlPool } from '../../services/nexus-mail-control-plane/src/database/database.js';
import { externalMailRuntime } from '../../services/nexus-mail-control-plane/src/external-accounts/runtime.js';
import { FakeHome, memoryPool, testConfig } from '../../services/nexus-mail-control-plane/src/test-support/harness.js';
import {
  adminClient,
  createMailbox,
  eventually,
  loadStack,
  submissionTransport,
  type TestMailbox,
} from './support/stack.js';

/**
 * The control plane against the running Stalwart: provisioning goes through the real management
 * API and Stalwart's own webhook delivers signed message-trace events.
 */
describe('control plane with Stalwart', () => {
  const stack = loadStack();
  const admin = adminClient(stack);
  const secret = randomBytes(32).toString('hex');
  const serviceToken = randomBytes(32).toString('hex');
  let app: INestApplication;
  let pool: SqlPool;
  let baseUrl: string;
  let webhookId: string;
  let sender: TestMailbox;
  const created: string[] = [];

  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${serviceToken}`,
        'content-type': 'application/json',
        'x-nexus-actor': 'integration',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return { status: response.status, body: text ? (JSON.parse(text) as Record<string, unknown>) : {} };
  };

  beforeAll(async () => {
    pool = memoryPool();
    await migrate(pool);
    app = await createApp(
      testConfig({
        SERVICE_TOKENS: serviceToken,
        WEBHOOK_SECRET: secret,
        SYSTEM_DOMAINS: 'example.com,example.net,example.org',
        STALWART_URL: stack.httpUrl,
      }),
      {
        pool,
        stalwart: admin,
        dns: () => Promise.resolve([]),
        clock: () => new Date(),
        verifyAccessToken: () => Promise.resolve(null),
        verifyLogoutToken: () => Promise.resolve(null),
        probeCertificate: () => Promise.reject(new Error('no TLS endpoint in this test')),
        home: new FakeHome(),
        externalMail: externalMailRuntime(testConfig()),
        push: { adapters: {}, disabled: [] },
      },
      false,
    );
    await app.listen(0, '127.0.0.1');
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    // The stack's example.com already exists on the server; the control plane adopts it by recording it.
    await pool.query(
      "INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at) VALUES ('example.com', NULL, 'system', 'x', now())",
    );
    webhookId = String(
      (
        await admin.create('x:WebHook', {
          url: `${baseUrl}/internal/webhooks/stalwart`,
          signatureKey: { '@type': 'Value', secret },
          throttle: 200,
          eventsPolicy: 'include',
          events: {
            'queue.message-queued': true,
            'delivery.delivered': true,
            'delivery.completed': true,
            'message-ingest.ham': true,
          },
        })
      ).id,
    );
    await admin.reloadSettings();
    sender = await createMailbox(admin, 'cp-sender', 'example.com');
  });

  afterAll(async () => {
    for (const id of created) await call('DELETE', `/v1/mailboxes/${id}`);
    await admin.destroy('x:WebHook', [webhookId]);
    await admin.deleteAccount(sender.id);
    await app.close();
  });

  it('provisions a mailbox without a quota and its alias on the mail server', async () => {
    const localPart = `cp-${randomBytes(4).toString('hex')}`;
    const mailbox = await call('POST', '/v1/mailboxes', {
      localPart,
      domain: 'example.com',
      ownerSubject: 'sub-1',
    });
    expect(mailbox.status).toBe(201);
    const id = String(mailbox.body['id']);
    created.push(id);
    const account = await admin.account(id);
    // Mailboxes have no quota on the mail server (decision 37).
    expect(account).toMatchObject({ emailAddress: `${localPart}@example.com`, quotaBytes: 0 });

    const aliasPart = `${localPart}-alias`;
    const aliases = await call('PUT', `/v1/mailboxes/${id}/aliases`, { aliases: [aliasPart] });
    expect(aliases.body['aliases']).toEqual([`${aliasPart}@example.com`]);
    expect((await admin.account(id))?.aliases.map((alias) => alias.name)).toEqual([aliasPart]);
  });

  it('records signed delivery events from the Stalwart webhook as message trace', async () => {
    const recipient = await call('POST', '/v1/mailboxes', {
      localPart: `cp-rcpt-${randomBytes(4).toString('hex')}`,
      domain: 'example.com',
      ownerSubject: 'sub-2',
    });
    created.push(String(recipient.body['id']));
    const messageId = `<cp-${randomBytes(6).toString('hex')}@example.com>`;
    await submissionTransport(stack, sender).sendMail({
      from: sender.address,
      to: String(recipient.body['address']),
      subject: 'Trace probe',
      text: 'Body that must not reach the trace store.',
      messageId,
    });
    const from = new Date(Date.now() - 60_000).toISOString();
    const to = new Date(Date.now() + 60_000).toISOString();
    const events = await eventually(async () => {
      const result = await fetch(
        `${baseUrl}/v1/trace?address=${encodeURIComponent(String(recipient.body['address']))}&from=${from}&to=${to}`,
        { headers: { authorization: `Bearer ${serviceToken}` } },
      );
      const list = (await result.json()) as { event: string }[];
      return list.some((event) => event.event.startsWith('delivery.')) ? list : undefined;
    }, 30_000);
    expect(events.map((event) => event.event)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^delivery\./)]),
    );
    const stored = await pool.query('SELECT details FROM message_trace');
    expect(JSON.stringify(stored.rows)).not.toContain('must not reach');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
