// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/retention.test.ts
// Responsibility:   Implements retention.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { INestApplication } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../services/nexus-mail-control-plane/src/bootstrap.js';
import { migrate, type SqlPool } from '../../services/nexus-mail-control-plane/src/database/database.js';
import { externalMailRuntime } from '../../services/nexus-mail-control-plane/src/external-accounts/runtime.js';
import { FakeHome, memoryPool, testConfig } from '../../services/nexus-mail-control-plane/src/test-support/harness.js';
import { adminClient, createMailbox, loadStack, type TestMailbox, withImap } from './support/stack.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function message(subject: string, date: Date): string {
  return [
    'From: sender@example.net',
    'To: owner@example.com',
    `Subject: ${subject}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: <${randomBytes(6).toString('hex')}@example.net>`,
    '',
    'Retention probe.',
    '',
  ].join('\r\n');
}

/**
 * Organization mail retention against the running Stalwart, managed with an API key created like the one of
 * stalwart-init, as in production. Old messages get their received date through IMAP APPEND.
 */
describe('mail retention with Stalwart', () => {
  const stack = loadStack();
  const admin = adminClient(stack);
  const serviceToken = randomBytes(32).toString('hex');
  const organizationId = randomUUID();
  const old = new Date(Date.now() - 400 * DAY_MS);
  let app: INestApplication;
  let pool: SqlPool;
  let baseUrl: string;
  let apiKeyId: string;
  let regular: TestMailbox;
  let held: TestMailbox;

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

  const subjects = (mailbox: TestMailbox) =>
    withImap(stack, mailbox, async (client) => {
      const lock = await client.getMailboxLock('INBOX');
      try {
        const found: string[] = [];
        if (client.mailbox && client.mailbox.exists > 0) {
          for await (const item of client.fetch('1:*', { envelope: true })) {
            found.push(item.envelope?.subject ?? '');
          }
        }
        return found.sort();
      } finally {
        lock.release();
      }
    });

  const seed = (mailbox: TestMailbox) =>
    withImap(stack, mailbox, async (client) => {
      await client.append('INBOX', message('old', old), [], old);
      await client.append('INBOX', message('new', new Date()), []);
    });

  beforeAll(async () => {
    const key = await admin.create('x:ApiKey', {
      description: 'Nexus Mail retention integration test',
      permissions: { '@type': 'Inherit' },
      allowedIps: {},
    });
    apiKeyId = String(key.id);
    const stalwart = new StalwartAdminClient({
      baseUrl: stack.httpUrl,
      auth: { type: 'bearer', token: String(key['secret']) },
    });
    pool = memoryPool();
    await migrate(pool);
    app = await createApp(
      testConfig({ SERVICE_TOKENS: serviceToken, STALWART_URL: stack.httpUrl, RETENTION_BATCH_SIZE: '1' }),
      {
        pool,
        stalwart,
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

    expect((await call('PUT', `/v1/organizations/${organizationId}`, { name: 'Retention' })).status).toBe(
      204,
    );
    // The stack's example.com exists on the server; here it belongs to the organization.
    await pool.query(
      "INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at) VALUES ('example.com', $1, 'customer', 'x', now())",
      [organizationId],
    );
    regular = await createMailbox(admin, 'ret-user', 'example.com');
    held = await createMailbox(admin, 'ret-held', 'example.com');
    for (const mailbox of [regular, held]) {
      await pool.query(
        "INSERT INTO mailboxes (id, address, domain, kind, owner_subject, legal_hold) VALUES ($1, $2, 'example.com', 'user', 'sub-retention', false)",
        [mailbox.id, mailbox.address],
      );
      await seed(mailbox);
    }
    expect((await call('PUT', `/v1/mailboxes/${held.id}/legal-hold`, { enabled: true })).status).toBe(200);
  });

  afterAll(async () => {
    await admin.deleteAccount(regular.id);
    await admin.deleteAccount(held.id);
    await admin.destroy('x:ApiKey', [apiKeyId]);
    await app.close();
  });

  it('destroys messages past the retention period and spares mailboxes under legal hold', async () => {
    expect(await subjects(regular)).toEqual(['new', 'old']);
    const retention = await call('PUT', `/v1/organizations/${organizationId}/retention`, {
      retentionDays: 30,
    });
    expect(retention.body).toEqual({ retentionDays: 30 });

    const run = await call('POST', '/v1/organizations/maintenance/apply-retention');
    expect(run.status).toBe(200);
    expect(run.body).toEqual({ mailboxes: 1, held: 1, failed: 0, deleted: 1 });
    expect(await subjects(regular)).toEqual(['new']);
    expect(await subjects(held)).toEqual(['new', 'old']);

    const again = await call('POST', '/v1/organizations/maintenance/apply-retention');
    expect(again.body).toEqual({ mailboxes: 1, held: 1, failed: 0, deleted: 0 });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
