// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/shared-mailbox.test.ts
// Responsibility:   Implements shared-mailbox.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, MAIL, messageIdsInRole, openSession, SUBMISSION } from './support/jmap.js';
import {
  adminClient,
  createMailbox,
  eventually,
  inboundTransport,
  loadStack,
  type Stack,
  submissionTransport,
  type TestMailbox,
  withImap,
} from './support/stack.js';

/**
 * Shared mailboxes (RFC 4314 ACLs exposed through JMAP `shareWith`, ADR-0030) against the running
 * Stalwart: delivery to the group address, access of a member, withdrawal of access, folders created
 * after a grant, and sending as the shared mailbox.
 */
describe('shared mailbox with Stalwart', () => {
  let stack: Stack;
  let admin: StalwartAdminClient;
  let member: TestMailbox;
  let outsider: TestMailbox;
  let sharedId: string;
  let sharedAddress: string;

  const deliver = async (subject: string): Promise<string> => {
    const id = `<${randomBytes(6).toString('hex')}@shared.test>`;
    await inboundTransport(stack, 'mail.example.org').sendMail({
      envelope: { from: 'sender@example.org', to: [sharedAddress] },
      raw: [
        'From: Sender <sender@example.org>',
        `To: ${sharedAddress}`,
        `Subject: ${subject}`,
        `Message-ID: ${id}`,
        `Date: ${new Date().toUTCString()}`,
        '',
        'Shared mailbox probe.',
        '',
      ].join('\r\n'),
    });
    return id;
  };

  const sharedInbox = async (mailbox: TestMailbox): Promise<string[]> => {
    const session = await openSession(stack, mailbox);
    return messageIdsInRole(stack, session, sharedId, 'inbox');
  };

  beforeAll(async () => {
    stack = loadStack();
    admin = adminClient(stack);
    member = await createMailbox(admin, 'sh-member', 'example.com');
    outsider = await createMailbox(admin, 'sh-outsider', 'example.com');
    const name = `sh-biuro-${randomBytes(3).toString('hex')}`;
    sharedId = await admin.createGroup({ name, domain: 'example.com', quotaBytes: 50 * 1024 * 1024 });
    sharedAddress = `${name}@example.com`;
  });

  afterAll(async () => {
    for (const id of [member.id, outsider.id, sharedId]) await admin.deleteAccount(id);
  });

  it('delivers mail to the group address without a login of its own', async () => {
    await deliver('before the grant');
    const total = await eventually(async () => {
      const { total: count } = await admin.emailPage(sharedId, 0, 50);
      return count > 0 ? count : undefined;
    });
    expect(total).toBeGreaterThan(0);
  });

  it('shows the shared account to a member only after a grant and lists its mail', async () => {
    const before = await openSession(stack, member);
    expect(Object.keys(before.accounts)).not.toContain(sharedId);

    expect(await admin.shareFolders(sharedId, member.id, 'read')).toBeGreaterThan(0);
    const granted = await openSession(stack, member);
    expect(Object.keys(granted.accounts)).toContain(sharedId);
    expect(granted.accounts[sharedId]?.isPersonal).toBe(false);
    const id = await deliver('after the grant');
    const seen = await eventually(async () => {
      const ids = await sharedInbox(member);
      return ids.some((messageId) => id.includes(messageId)) ? ids : undefined;
    });
    expect(seen.length).toBeGreaterThan(0);

    const outsiderSession = await openSession(stack, outsider);
    expect(Object.keys(outsiderSession.accounts)).not.toContain(sharedId);
    await expect(messageIdsInRole(stack, outsiderSession, sharedId, 'inbox')).rejects.toThrow();
  });

  it('does not let a read-only member change the shared mailbox', async () => {
    const session = await openSession(stack, member);
    const responses = await call(
      stack,
      session,
      [MAIL],
      [
        [
          'Mailbox/set',
          { accountId: sharedId, create: { folder: { name: 'Intruder', parentId: null } } },
          'c',
        ],
      ],
    );
    expect(responses[0]?.[1]['notCreated']).toMatchObject({ folder: { type: 'forbidden' } });
  });

  it('withdraws access when the grant is removed', async () => {
    expect(await admin.shareFolders(sharedId, member.id, null)).toBeGreaterThan(0);
    const session = await openSession(stack, member);
    expect(Object.keys(session.accounts)).not.toContain(sharedId);
  });

  it('does not extend a read grant to folders created later', async () => {
    await admin.shareFolders(sharedId, member.id, 'read');
    const owner = await admin.account(sharedId);
    expect(owner).not.toBeNull();
    await withImap(stack, member, async (client) => {
      const listed = await client.list();
      expect(listed.length).toBeGreaterThan(0);
    });
    // A folder made after the grant is not shared with the member (the grant lists the folders it covered).
    const adminSession = await openSession(stack, {
      ...member,
      address: stack.adminUser,
      password: stack.adminPassword,
    });
    await call(
      stack,
      adminSession,
      [MAIL],
      [['Mailbox/set', { accountId: sharedId, create: { later: { name: 'Later', parentId: null } } }, 'l']],
    );
    const memberSession = await openSession(stack, member);
    const [folders] = await call(
      stack,
      memberSession,
      [MAIL],
      [['Mailbox/get', { accountId: sharedId, ids: null, properties: ['name'] }, 'g']],
    );
    const names = (folders?.[1]['list'] as { name: string }[]).map((folder) => folder.name);
    expect(names).not.toContain('Later');
    await admin.shareFolders(sharedId, member.id, null);
  });

  /** Submits a message from the member's own account with the identity of `from`; returns the submission result. */
  const sendFrom = async (from: string, subject: string): Promise<Record<string, unknown>> => {
    const session = await openSession(stack, member);
    const accountId = session.accountId;
    const [identities, drafts] = await call(
      stack,
      session,
      [MAIL, SUBMISSION],
      [
        ['Identity/get', { accountId, ids: null }, 'i'],
        ['Mailbox/query', { accountId, filter: { role: 'drafts' } }, 'd'],
      ],
    );
    const identityId = (identities?.[1]['list'] as { id: string; email: string }[]).find(
      (entry) => entry.email === from,
    )?.id;
    const draftsId = (drafts?.[1]['ids'] as string[])[0] ?? '';
    const responses = await call(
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
                mailboxIds: { [draftsId]: true },
                keywords: { $draft: true },
                from: [{ email: from }],
                to: [{ email: outsider.address }],
                subject,
                bodyValues: { text: { value: 'Sent as the shared mailbox.' } },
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
              send: {
                identityId: identityId ?? 'none',
                emailId: '#draft',
                envelope: { mailFrom: { email: from }, rcptTo: [{ email: outsider.address }] },
              },
            },
          },
          's',
        ],
      ],
    );
    return responses[1]?.[1] ?? {};
  };

  it('sends as the shared mailbox only with the read-send right', async () => {
    // Stalwart 0.16.24: `read-send` makes the member a member of the group account, which gives the
    // member an identity with the shared address in the member's own account.
    await admin.shareFolders(sharedId, member.id, 'read-send');
    const sent = await sendFrom(sharedAddress, 'as the shared mailbox');
    expect(sent['notCreated']).toBeUndefined();
    expect(Object.keys(sent['created'] as Record<string, unknown>)).toEqual(['send']);
    const received = await eventually(async () => {
      const session = await openSession(stack, outsider);
      const responses = await call(
        stack,
        session,
        [MAIL],
        [
          ['Email/query', { accountId: session.accountId, filter: { subject: 'as the shared mailbox' } }, 'q'],
          [
            'Email/get',
            {
              accountId: session.accountId,
              '#ids': { resultOf: 'q', name: 'Email/query', path: '/ids' },
              properties: ['from'],
            },
            'g',
          ],
        ],
      );
      const list = responses[1]?.[1]['list'] as { from: { email: string }[] }[] | undefined;
      return list?.[0]?.from;
    });
    expect(received.map((sender) => sender.email)).toEqual([sharedAddress]);

    await admin.shareFolders(sharedId, member.id, 'read');
    const refused = await sendFrom(sharedAddress, 'read only');
    expect(refused['created']).toBeUndefined();
    await expect(
      submissionTransport(stack, member).sendMail({
        envelope: { from: sharedAddress, to: [outsider.address] },
        raw: `From: ${sharedAddress}\r\nTo: ${outsider.address}\r\nSubject: read only\r\n\r\nx\r\n`,
      }),
    ).rejects.toThrow(/not allowed to send from this address/);
    await admin.shareFolders(sharedId, member.id, null);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
