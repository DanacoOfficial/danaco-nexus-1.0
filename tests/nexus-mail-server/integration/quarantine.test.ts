// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/quarantine.test.ts
// Responsibility:   Implements quarantine.test.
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
import {
  adminClient,
  createMailbox,
  eventually,
  fetchByMessageId,
  inboundTransport,
  loadStack,
  signAs,
  type TestMailbox,
  withImap,
} from './support/stack.js';

/** Folder with the `\Junk` special use in Stalwart's default layout. */
const JUNK = 'Junk Mail';

function message(to: string, subject: string, headers: string[] = []): { id: string; raw: string } {
  const id = `<${randomBytes(6).toString('hex')}@example.org>`;
  const raw = [
    'From: Sender <sender@example.org>',
    `To: ${to}`,
    `Subject: ${subject}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${id}`,
    ...headers,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'Quarantine probe body.',
    '',
  ].join('\r\n');
  return { id, raw };
}

interface QuarantineEntry {
  id: string;
  mailboxId: string;
  mailbox: string;
  from: string;
  subject: string;
  receivedAt: string;
  spamScore: number | null;
}

/**
 * Organization quarantine against the running Stalwart, managed with an API key inheriting the administrator
 * permissions, as in production. The dev filter's verdict is not deterministic for local senders, so spam is
 * placed in Junk by IMAP APPEND with the headers Stalwart writes.
 */
describe('quarantine with Stalwart', () => {
  const stack = loadStack();
  const admin = adminClient(stack);
  const serviceToken = randomBytes(32).toString('hex');
  const organizationId = randomUUID();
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

  const quarantine = async () => {
    const listing = await call('GET', `/v1/organizations/${organizationId}/quarantine`);
    expect(listing.status).toBe(200);
    expect(listing.body['failed']).toBe(0);
    return listing.body['messages'] as QuarantineEntry[];
  };

  const quarantineSpam = async (mailbox: TestMailbox, subject: string) => {
    const { raw } = message(mailbox.address, subject, [
      'X-Spam-Status: Yes',
      'X-Spam-Score: spam, score=12.50',
    ]);
    await withImap(stack, mailbox, (client) => client.append(JUNK, raw, ['$Junk']));
    const entry = (await quarantine()).find(
      (item) => item.mailboxId === mailbox.id && item.subject === subject,
    );
    expect(entry).toBeDefined();
    return entry!;
  };

  const folder = (mailbox: TestMailbox, path: string) =>
    withImap(stack, mailbox, async (client) => {
      const lock = await client.getMailboxLock(path);
      try {
        const found: { subject: string; flags: string[] }[] = [];
        if (client.mailbox && client.mailbox.exists > 0) {
          for await (const item of client.fetch('1:*', { envelope: true, flags: true })) {
            found.push({ subject: item.envelope?.subject ?? '', flags: [...(item.flags ?? [])] });
          }
        }
        return found;
      } finally {
        lock.release();
      }
    });

  beforeAll(async () => {
    const key = await admin.create('x:ApiKey', {
      description: 'Nexus Mail quarantine integration test',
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
      testConfig({ SERVICE_TOKENS: serviceToken, STALWART_URL: stack.httpUrl }),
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

    expect((await call('PUT', `/v1/organizations/${organizationId}`, { name: 'Quarantine' })).status).toBe(
      204,
    );
    // The stack's example.com exists on the server; here it belongs to the organization.
    await pool.query(
      "INSERT INTO domains (name, organization_id, kind, ownership_token, verified_at) VALUES ('example.com', $1, 'customer', 'x', now())",
      [organizationId],
    );
    regular = await createMailbox(admin, 'qua-user', 'example.com');
    held = await createMailbox(admin, 'qua-held', 'example.com');
    for (const mailbox of [regular, held]) {
      await pool.query(
        "INSERT INTO mailboxes (id, address, domain, kind, owner_subject, legal_hold) VALUES ($1, $2, 'example.com', 'user', 'sub-quarantine', false)",
        [mailbox.id, mailbox.address],
      );
    }
    expect((await call('PUT', `/v1/mailboxes/${held.id}/legal-hold`, { enabled: true })).status).toBe(200);
  });

  afterAll(async () => {
    await admin.deleteAccount(regular.id);
    await admin.deleteAccount(held.id);
    await admin.destroy('x:ApiKey', [apiKeyId]);
    await app.close();
  });

  it('writes the spam score of inbound mail into X-Spam-Score, not X-Spam-Status', async () => {
    const { id, raw } = message(regular.address, 'scored inbound');
    await inboundTransport(stack, 'mail.example.org').sendMail({
      envelope: { from: 'sender@example.org', to: [regular.address] },
      raw: await signAs(stack, 'example.org', raw),
    });
    const source = await eventually(() =>
      withImap(stack, regular, (client) => fetchByMessageId(client, 'INBOX', id)),
    );
    expect(source).toMatch(/^X-Spam-Score: (ham|spam), score=-?\d+(\.\d+)?\r?$/m);
    expect(source).toMatch(/^X-Spam-Status: (Yes|No)\r?$/m);
  });

  it('lists quarantined mail by headers only and releases it into the Inbox as not junk', async () => {
    const entry = await quarantineSpam(regular, 'spam to release');
    expect(entry).toMatchObject({ mailbox: regular.address, from: 'sender@example.org', spamScore: 12.5 });
    expect(Object.keys(entry).sort()).toEqual(
      ['from', 'id', 'mailbox', 'mailboxId', 'receivedAt', 'spamScore', 'subject'].sort(),
    );

    const release = await call(
      'POST',
      `/v1/organizations/${organizationId}/quarantine/${regular.id}/${entry.id}/release`,
    );
    expect(release.status).toBe(204);
    const released = (await folder(regular, 'INBOX')).find((item) => item.subject === 'spam to release');
    expect(released?.flags).toContain('$NotJunk');
    expect(released?.flags).not.toContain('$Junk');
    expect((await folder(regular, JUNK)).map((item) => item.subject)).not.toContain('spam to release');
    expect((await quarantine()).some((item) => item.id === entry.id)).toBe(false);

    const again = await call(
      'POST',
      `/v1/organizations/${organizationId}/quarantine/${regular.id}/${entry.id}/release`,
    );
    expect(again.status).toBe(404);
  });

  it('deletes quarantined mail and refuses deletion under legal hold', async () => {
    const entry = await quarantineSpam(regular, 'spam to delete');
    const deleted = await call(
      'DELETE',
      `/v1/organizations/${organizationId}/quarantine/${regular.id}/${entry.id}`,
    );
    expect(deleted.status).toBe(204);
    expect((await quarantine()).some((item) => item.id === entry.id)).toBe(false);
    expect((await folder(regular, JUNK)).map((item) => item.subject)).not.toContain('spam to delete');

    const kept = await quarantineSpam(held, 'spam under hold');
    const refused = await call(
      'DELETE',
      `/v1/organizations/${organizationId}/quarantine/${held.id}/${kept.id}`,
    );
    expect(refused.status).toBe(409);
    expect((await quarantine()).some((item) => item.id === kept.id)).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
