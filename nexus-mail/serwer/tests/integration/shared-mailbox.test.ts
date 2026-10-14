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

  it('does not extend a grant to folders created later', async () => {
    await admin.shareFolders(sharedId, member.id, 'read-send');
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

  it('sends as the shared mailbox only with the read-send right', async () => {
    await admin.shareFolders(sharedId, member.id, 'read-send');
    const session = await openSession(stack, member);
    const [identities] = await call(
      stack,
      session,
      [MAIL, SUBMISSION],
      [['Identity/get', { accountId: sharedId, ids: null }, 'i']],
    );
    const identity = (identities?.[1]['list'] as { id: string; email: string }[] | undefined)?.find(
      (entry) => entry.email === sharedAddress,
    );
    expect(identity).toBeDefined();
    await admin.shareFolders(sharedId, member.id, 'read');
    const denied = await openSession(stack, member);
    const [readOnly] = await call(
      stack,
      denied,
      [MAIL, SUBMISSION],
      [['Identity/get', { accountId: sharedId, ids: null }, 'i']],
    ).catch(() => [undefined]);
    const readOnlyList = (readOnly?.[1]['list'] as unknown[] | undefined) ?? [];
    expect(readOnlyList.length).toBe(0);
    await admin.shareFolders(sharedId, member.id, null);
  });
});
