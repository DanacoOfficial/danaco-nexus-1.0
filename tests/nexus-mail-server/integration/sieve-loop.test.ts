// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/sieve-loop.test.ts
// Responsibility:   Implements sieve-loop.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, openSession, SIEVE, messageIdsInRole, upload, type JmapSession } from './support/jmap.js';
import {
  adminClient,
  createMailbox,
  eventually,
  inboundTransport,
  loadStack,
  type Stack,
  type TestMailbox,
} from './support/stack.js';

/**
 * Sieve scripts run on the server (ADR-0003). Two mailboxes that forward to each other would send one
 * message around forever; the interpreter limits (`SieveUserInterpreter`) and the hop limit of the MTA
 * must end the loop, leaving the queue empty and a bounded number of copies behind.
 */
describe('Sieve forwarding loop with Stalwart', () => {
  let stack: Stack;
  let admin: StalwartAdminClient;
  let first: TestMailbox;
  let second: TestMailbox;

  const activate = async (session: JmapSession, name: string, script: string): Promise<void> => {
    const blobId = await upload(stack, session, session.accountId, script, 'application/sieve');
    const responses = await call(
      stack,
      session,
      [SIEVE],
      [
        [
          'SieveScript/set',
          {
            accountId: session.accountId,
            create: { script: { name, blobId } },
            onSuccessActivateScript: '#script',
          },
          's',
        ],
      ],
    );
    expect(responses[0]?.[1]['notCreated']).toBeUndefined();
  };

  const copies = async (mailbox: TestMailbox): Promise<number> => {
    const session = await openSession(stack, mailbox);
    return (await messageIdsInRole(stack, session, session.accountId, 'inbox')).length;
  };

  beforeAll(async () => {
    stack = loadStack();
    admin = adminClient(stack);
    first = await createMailbox(admin, 'loop-a', 'example.com');
    second = await createMailbox(admin, 'loop-b', 'example.com');
    await activate(
      await openSession(stack, first),
      'forward',
      `require ["copy"];\nredirect :copy "${second.address}";\n`,
    );
    await activate(
      await openSession(stack, second),
      'forward',
      `require ["copy"];\nredirect :copy "${first.address}";\n`,
    );
  });

  afterAll(async () => {
    for (const mailbox of [first, second] as (TestMailbox | undefined)[]) {
      if (mailbox) await admin.deleteAccount(mailbox.id);
    }
  });

  it('ends a mutual forwarding loop with a bounded number of copies and an empty queue', async () => {
    const id = `<${randomBytes(6).toString('hex')}@loop.test>`;
    await inboundTransport(stack, 'mail.example.org').sendMail({
      envelope: { from: 'sender@example.org', to: [first.address] },
      raw: [
        'From: Sender <sender@example.org>',
        `To: ${first.address}`,
        'Subject: Loop probe',
        `Message-ID: ${id}`,
        `Date: ${new Date().toUTCString()}`,
        '',
        'Round and round.',
        '',
      ].join('\r\n'),
    });
    await eventually(async () => ((await copies(first)) > 0 ? true : undefined));
    const queue = await eventually(async () => {
      const summary = await admin.queuedMessages();
      return summary.length === 0 ? summary : undefined;
    }, 90_000);
    expect(queue).toHaveLength(0);
    const total = (await copies(first)) + (await copies(second));
    expect(total).toBeGreaterThanOrEqual(2);
    expect(total).toBeLessThan(120);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
