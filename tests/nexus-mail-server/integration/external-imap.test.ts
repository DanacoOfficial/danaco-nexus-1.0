// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/external-imap.test.ts
// Responsibility:   Implements external-imap.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { ImapProvider } from '@nexus-mail/mail-connectors';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  adminClient,
  createMailbox,
  eventually,
  fetchByMessageId,
  loadStack,
  submissionTransport,
  withImap,
  type Stack,
  type TestMailbox,
} from './support/stack.js';

/**
 * Gate of the multi-account phase for accounts at other providers: the IMAP/SMTP adapter against the reference mail server (the
 * local Stalwart stack) — folders, message list and body, actions, sending with a copy in Sent.
 */

let stack: Stack;
let admin: StalwartAdminClient;
let owner: TestMailbox;
let sender: TestMailbox;

const id = () => `<${randomBytes(8).toString('hex')}@external-imap.test>`;

function provider(): ImapProvider {
  return new ImapProvider({
    settings: {
      imap: { host: '127.0.0.1', port: stack.imapsPort, security: 'tls' },
      smtp: { host: '127.0.0.1', port: stack.submissionsPort, security: 'tls' },
      email: owner.address,
    },
    credentials: { kind: 'password', username: owner.address, password: owner.password },
    referenceServer: { ca: stack.ca, servername: 'mail.example.com' },
  });
}

beforeAll(async () => {
  stack = loadStack();
  admin = adminClient(stack);
  owner = await createMailbox(admin, 'zewn-odbiorca', 'example.com');
  sender = await createMailbox(admin, 'zewn-nadawca', 'example.net');
});

afterAll(async () => {
  for (const mailbox of [owner, sender] as (TestMailbox | undefined)[]) {
    if (mailbox) await admin.deleteAccount(mailbox.id);
  }
});

describe('IMAP/SMTP adapter on the reference server', () => {
  it('logs in, lists folders, reads a delivered message and acts on it', async () => {
    const messageId = id();
    await submissionTransport(stack, sender).sendMail({
      from: sender.address,
      to: owner.address,
      subject: 'Zewnętrzne konto',
      text: 'Treść dla adaptera IMAP.',
      messageId,
    });
    await eventually(() => withImap(stack, owner, (client) => fetchByMessageId(client, 'INBOX', messageId)));

    const imap = provider();
    try {
      await imap.verify();
      const folders = await imap.folders();
      expect(folders.find((folder) => folder.role === 'inbox')).toMatchObject({ id: 'INBOX' });

      const page = await imap.messages({ folderId: 'INBOX', limit: 10 });
      const summary = page.items.find((item) => item.subject === 'Zewnętrzne konto');
      expect(summary).toMatchObject({ unread: true, from: { email: sender.address } });

      const detail = await imap.message('INBOX', summary!.id);
      expect(detail.text).toContain('Treść dla adaptera IMAP.');
      expect(detail.messageId).toBe(messageId);

      await imap.act('INBOX', [summary!.id], { type: 'mark-read' });
      await imap.act('INBOX', [summary!.id], { type: 'flag' });
      const unread = await imap.messages({ folderId: 'INBOX', limit: 10, unreadOnly: true });
      expect(unread.items.some((item) => item.id === summary!.id)).toBe(false);
      const found = await imap.messages({ folderId: 'INBOX', limit: 10, search: 'adaptera' });
      expect(found.items.map((item) => item.id)).toContain(summary!.id);
    } finally {
      await imap.close();
    }
  });

  it('sends through the submission port and keeps a copy in Sent', async () => {
    const imap = provider();
    const subject = `Wysyłka ${randomBytes(3).toString('hex')}`;
    try {
      await imap.send({
        from: { email: owner.address },
        to: [{ email: sender.address }],
        cc: [],
        bcc: [],
        subject,
        text: 'Wysłane przez adapter.',
      });
      const sent = await eventually(async () => {
        const sentFolder = (await imap.folders()).find((folder) => folder.role === 'sent');
        if (!sentFolder) return undefined;
        const page = await imap.messages({ folderId: sentFolder.id, limit: 10 });
        return page.items.find((item) => item.subject === subject);
      });
      expect(sent.unread).toBe(false);
      const delivered = await eventually(async () => {
        const items = await withImap(stack, sender, async (client) => {
          const lock = await client.getMailboxLock('INBOX');
          try {
            const found: string[] = [];
            for await (const message of client.fetch('1:*', { envelope: true })) {
              found.push(message.envelope?.subject ?? '');
            }
            return found;
          } finally {
            lock.release();
          }
        });
        return items.includes(subject) ? true : undefined;
      });
      expect(delivered).toBe(true);
    } finally {
      await imap.close();
    }
  });

  it('reports a wrong password as an authentication failure', async () => {
    const wrong = new ImapProvider({
      settings: {
        imap: { host: '127.0.0.1', port: stack.imapsPort, security: 'tls' },
        smtp: { host: '127.0.0.1', port: stack.submissionsPort, security: 'tls' },
        email: owner.address,
      },
      credentials: { kind: 'password', username: owner.address, password: 'nie-to-haslo' },
      referenceServer: { ca: stack.ca, servername: 'mail.example.com' },
    });
    await expect(wrong.folders()).rejects.toMatchObject({ code: 'auth' });
    await wrong.close();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
