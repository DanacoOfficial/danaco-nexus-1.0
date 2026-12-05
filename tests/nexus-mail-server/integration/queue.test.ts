// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/queue.test.ts
// Responsibility:   Implements queue.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../services/nexus-mail-control-plane/src/bootstrap.js';
import { migrate } from '../../services/nexus-mail-control-plane/src/database/database.js';
import { externalMailRuntime } from '../../services/nexus-mail-control-plane/src/external-accounts/runtime.js';
import { FakeHome, memoryPool, testConfig } from '../../services/nexus-mail-control-plane/src/test-support/harness.js';
import { call as jmap, MAIL, openSession, SUBMISSION } from './support/jmap.js';
import {
  adminClient,
  createMailbox,
  eventually,
  loadStack,
  type Stack,
  type TestMailbox,
} from './support/stack.js';

/**
 * The outgoing queue seen through the control plane against the running Stalwart. A message submitted
 * with a FUTURERELEASE hold (RFC 4865, ADR-0004) waits in the queue for an hour, which makes it a stable
 * subject: it must be listed with its envelope, counted, and removable before it is ever delivered.
 */
describe('queue with Stalwart', () => {
  const stack: Stack = loadStack();
  const serviceToken = randomBytes(32).toString('hex');
  let admin: StalwartAdminClient;
  let sender: TestMailbox;
  let app: INestApplication;
  let baseUrl: string;

  const control = async (method: string, path: string) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { authorization: `Bearer ${serviceToken}`, 'x-nexus-actor': 'integration' },
    });
    const text = await response.text();
    return { status: response.status, body: text ? (JSON.parse(text) as unknown) : null };
  };

  const hold = async (recipient: string): Promise<void> => {
    const session = await openSession(stack, sender);
    const accountId = session.accountId;
    const [drafts] = await jmap(
      stack,
      session,
      [MAIL],
      [['Mailbox/query', { accountId, filter: { role: 'drafts' } }, 'd']],
    );
    const draftsId = (drafts?.[1]['ids'] as string[])[0];
    const [identities] = await jmap(
      stack,
      session,
      [MAIL, SUBMISSION],
      [['Identity/get', { accountId, ids: null }, 'i']],
    );
    const identityId = (identities?.[1]['list'] as { id: string }[])[0]?.id;
    const responses = await jmap(
      stack,
      session,
      [MAIL, SUBMISSION],
      [
        [
          'Email/set',
          {
            accountId,
            create: {
              draft: {
                mailboxIds: { [draftsId ?? '']: true },
                keywords: { $draft: true },
                from: [{ email: sender.address }],
                to: [{ email: recipient }],
                subject: 'Held in the queue',
                bodyValues: { text: { value: 'Held for an hour.' } },
                textBody: [{ partId: 'text', type: 'text/plain' }],
              },
            },
          },
          'e',
        ],
        [
          'EmailSubmission/set',
          {
            accountId,
            create: {
              held: {
                identityId,
                emailId: '#draft',
                envelope: {
                  mailFrom: { email: sender.address, parameters: { HOLDFOR: '3600' } },
                  rcptTo: [{ email: recipient }],
                },
              },
            },
          },
          's',
        ],
      ],
    );
    expect(responses[1]?.[1]['notCreated']).toBeUndefined();
  };

  beforeAll(async () => {
    admin = adminClient(stack);
    sender = await createMailbox(admin, 'queue-sender', 'example.com');
    const pool = memoryPool();
    await migrate(pool);
    app = await createApp(
      testConfig({ SERVICE_TOKENS: serviceToken, STALWART_URL: stack.httpUrl }),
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
  });

  afterAll(async () => {
    await admin.deleteAccount(sender.id);
    await app.close();
  });

  it('lists a held message with its envelope, counts it and cancels it before delivery', async () => {
    const recipient = `held-${randomBytes(3).toString('hex')}@outside.test`;
    await hold(recipient);
    const entry = await eventually(async () => {
      const listing = await control('GET', '/v1/queue?limit=500');
      return (listing.body as { id: string; returnPath: string; recipients: string[] }[]).find((message) =>
        message.recipients.includes(recipient),
      );
    });
    expect(entry.returnPath).toBe(sender.address);

    const summary = (await control('GET', '/v1/queue/summary')).body as { total: number };
    expect(summary.total).toBeGreaterThanOrEqual(1);

    expect((await control('DELETE', `/v1/queue/${entry.id}`)).status).toBe(204);
    const after = (await control('GET', '/v1/queue?limit=500')).body as { id: string }[];
    expect(after.some((message) => message.id === entry.id)).toBe(false);
    expect((await control('DELETE', `/v1/queue/${entry.id}`)).status).toBe(204);

    const audit = (await control('GET', '/v1/audit?limit=20')).body as { action: string; target: string }[];
    expect(audit.some((row) => row.action === 'queue.cancel' && row.target === entry.id)).toBe(true);
  });

  it('shows the server in the monitoring view', async () => {
    const monitoring = (await control('GET', '/v1/monitoring')).body as {
      mailServer: { ok: boolean };
      queue: { total: number } | null;
    };
    expect(monitoring.mailServer.ok).toBe(true);
    expect(monitoring.queue).not.toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
