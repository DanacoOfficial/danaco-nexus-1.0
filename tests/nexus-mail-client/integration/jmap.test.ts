// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/integration/jmap.test.ts
// Responsibility:   Implements jmap.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  JmapClient,
  MailApi,
  type Mailbox,
  type StateChange,
  subscribe,
} from '../../../packages/nexus-mail-jmap-client/src/index.js';

/**
 * The shared JMAP client against the local Stalwart stack of nexus-mail-server
 * (`tools/nexus-mail-server/dev-stack.sh up`). Mailboxes are created through the management API with passwords, so
 * the test authenticates with Basic; production clients send Nexus Accounts bearer tokens.
 */
const run =
  process.env['DANACO_NEXUS_1_STACK_RUN'] ?? join(import.meta.dirname, '../../../.run/nexus-mail-server');
const settings = existsSync(join(run, 'stack.env'))
  ? Object.fromEntries(
      readFileSync(join(run, 'stack.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('='))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
    )
  : null;
if (!settings) throw new Error(`Local stack is not running: ${run}/stack.env missing`);
const httpUrl = String(settings['STALWART_HTTP_URL']);
const admin = `Basic ${Buffer.from(`${String(settings['STALWART_ADMIN_USER'])}:${readFileSync(join(run, 'secrets/admin'), 'utf8').trim()}`).toString('base64')}`;

async function management(method: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await fetch(`${httpUrl}/jmap`, {
    method: 'POST',
    headers: { authorization: admin, 'content-type': 'application/json' },
    body: JSON.stringify({
      using: ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'],
      methodCalls: [[method, args, 'c0']],
    }),
  });
  const body = (await response.json()) as { methodResponses: [string, Record<string, unknown>, string][] };
  return body.methodResponses[0]![1];
}

interface Account {
  id: string;
  address: string;
  client: JmapClient;
}

async function createAccount(prefix: string): Promise<Account> {
  const domains = await management('x:Domain/query', { filter: { name: 'example.com' } });
  const domainId = String((domains['ids'] as string[])[0]);
  const name = `${prefix}-${randomBytes(4).toString('hex')}`;
  const password = `Pw-${randomBytes(12).toString('hex')}`;
  const created = await management('x:Account/set', {
    create: {
      n: {
        '@type': 'User',
        name,
        domainId,
        credentials: { '0': { '@type': 'Password', secret: password } },
        memberGroupIds: {},
        roles: { '@type': 'User' },
        permissions: { '@type': 'Inherit' },
        quotas: {},
        aliases: {},
        encryptionAtRest: { '@type': 'Disabled' },
        locale: 'pl-PL',
        timeZone: 'Europe/Warsaw',
      },
    },
  });
  const id = (created['created'] as Record<string, { id: string }>)['n']!.id;
  const address = `${name}@example.com`;
  const basic = `Basic ${Buffer.from(`${address}:${password}`).toString('base64')}`;
  return {
    id,
    address,
    client: new JmapClient({
      sessionUrl: `${httpUrl}/jmap/session`,
      sameOrigin: true,
      authorization: () => Promise.resolve(basic),
    }),
  };
}

let alice: Account;
let bob: Account;

beforeAll(async () => {
  alice = await createAccount('jmap-alice');
  bob = await createAccount('jmap-bob');
});

afterAll(async () => {
  await management('x:Account/set', { destroy: [alice.id, bob.id] });
});

function role(mailboxes: Mailbox[], name: Mailbox['role']): Mailbox {
  const mailbox = mailboxes.find((entry) => entry.role === name);
  if (!mailbox) throw new Error(`no ${String(name)} mailbox`);
  return mailbox;
}

async function eventually<T>(action: () => Promise<T | undefined>, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await action();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error('condition not met in time');
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

describe('JMAP client against Stalwart', () => {
  it('sends a message from a draft, moves it to Sent and delivers it with push notification', async () => {
    const aliceMail = await MailApi.open(alice.client);
    const bobMail = await MailApi.open(bob.client);
    const aliceBoxes = (await aliceMail.mailboxes()).list;
    const bobInbox = role((await bobMail.mailboxes()).list, 'inbox');
    const changes: StateChange[] = [];
    const stop = await subscribe(bob.client, {
      types: ['Email'],
      onStateChange: (change) => changes.push(change),
    });

    const identity = (await aliceMail.identities()).list.find((entry) => entry.email === alice.address);
    expect(identity).toBeDefined();
    const upload = await alice.client.upload(
      aliceMail.accountId,
      new TextEncoder().encode('%PDF-1.4 test'),
      'application/pdf',
    );
    const subject = `JMAP ${randomBytes(4).toString('hex')}`;
    const draftId = await aliceMail.saveDraft(
      {
        identity: { name: 'Alice', email: alice.address },
        to: [{ name: 'Bob', email: bob.address }],
        subject,
        textBody: 'Cześć Bob',
        htmlBody: '<p>Cześć <b>Bob</b></p>',
        attachments: [
          { blobId: upload.blobId, type: 'application/pdf', name: 'umowa.pdf', size: upload.size },
        ],
      },
      role(aliceBoxes, 'drafts').id,
    );
    await aliceMail.submit({
      emailId: draftId,
      identityId: identity!.id,
      draftsMailboxId: role(aliceBoxes, 'drafts').id,
      sentMailboxId: role(aliceBoxes, 'sent').id,
    });

    const received = await eventually(async () => {
      const page = await bobMail.page({ limit: 10, filter: { inMailbox: bobInbox.id, subject } });
      return page.emails.list[0];
    });
    expect(received).toMatchObject({ subject, hasAttachment: true, from: [{ email: alice.address }] });
    const full = (await bobMail.emails([received.id])).list[0]!;
    expect(
      Object.values(full.bodyValues)
        .map((value) => value.value)
        .join(' '),
    ).toContain('Cześć');
    expect(full.attachments[0]).toMatchObject({ name: 'umowa.pdf', type: 'application/pdf' });

    const sent = await eventually(async () => {
      const page = await aliceMail.page({
        limit: 10,
        filter: { inMailbox: role(aliceBoxes, 'sent').id, subject },
      });
      return page.emails.list[0];
    });
    expect(sent.keywords).not.toHaveProperty('$draft');

    await eventually(() =>
      Promise.resolve(
        changes.some((change) => change.changed[bobMail.accountId]?.['Email']) ? true : undefined,
      ),
    );
    stop();

    const state = (await bobMail.emails([received.id])).state;
    await bobMail.updateEmails({ [received.id]: { 'keywords/$seen': true, 'keywords/$flagged': true } });
    const delta = await bobMail.emailChanges(state);
    expect(delta.updated).toContain(received.id);
  });

  it('holds a scheduled message in the queue and cancels it', async () => {
    const aliceMail = await MailApi.open(alice.client);
    const boxes = (await aliceMail.mailboxes()).list;
    const identity = (await aliceMail.identities()).list[0]!;
    const draftId = await aliceMail.saveDraft(
      {
        identity: { name: 'Alice', email: alice.address },
        to: [{ email: bob.address }],
        subject: 'Later',
        textBody: 'later',
      },
      role(boxes, 'drafts').id,
    );
    const submissionId = await aliceMail.submit({
      emailId: draftId,
      identityId: identity.id,
      draftsMailboxId: role(boxes, 'drafts').id,
      sentMailboxId: role(boxes, 'sent').id,
      sendAt: { at: new Date(Date.now() + 3_600_000), from: alice.address, recipients: [bob.address] },
    });
    expect(await aliceMail.cancelSubmission(submissionId)).toBe(true);
  });

  it('reads and updates the vacation response', async () => {
    const bobMail = await MailApi.open(bob.client);
    await bobMail.setVacation({ isEnabled: true, subject: 'Urlop', textBody: 'Wracam w poniedziałek.' });
    expect(await bobMail.vacation()).toMatchObject({ isEnabled: true, subject: 'Urlop' });
    await bobMail.setVacation({ isEnabled: false });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
