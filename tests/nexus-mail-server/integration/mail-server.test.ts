// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/mail-server.test.ts
// Responsibility:   Implements mail-server.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { authenticate } from 'mailauth';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  adminClient,
  createMailbox,
  eventually,
  fetchByMessageId,
  inboundTransport,
  loadStack,
  pop3Count,
  signAs,
  sinkMessage,
  stackResolver,
  submissionTransport,
  withImap,
  type Stack,
  type TestMailbox,
} from './support/stack.js';

// Standard anti-malware test file (EICAR) and spam test string (GTUBE); both are inert by design.
const EICAR = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
const GTUBE = 'XJS*C4JDBQADN1.NSBN3*2IDNEN*GTUBE-STANDARD-ANTI-UBE-TEST-EMAIL*C.34X';

let stack: Stack;
let admin: StalwartAdminClient;
let alice: TestMailbox;
let bob: TestMailbox;

function messageId(): string {
  return `<${randomBytes(8).toString('hex')}@integration.test>`;
}

function rawMessage(from: string, to: string, id: string, subject: string, body: string): string {
  return [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `Message-ID: ${id}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    body,
    '',
  ].join('\r\n');
}

async function jmapMessageIds(mailbox: TestMailbox): Promise<string[]> {
  const authorization = `Basic ${Buffer.from(`${mailbox.address}:${mailbox.password}`).toString('base64')}`;
  const session = (await (
    await fetch(`${stack.httpUrl}/jmap/session`, { headers: { authorization } })
  ).json()) as {
    apiUrl: string;
    primaryAccounts: Record<string, string>;
  };
  const accountId = session.primaryAccounts['urn:ietf:params:jmap:mail']!;
  const api = new URL(session.apiUrl).pathname;
  const response = await fetch(`${stack.httpUrl}${api}`, {
    method: 'POST',
    headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify({
      using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'],
      methodCalls: [['Mailbox/query', { accountId, filter: { role: 'inbox' } }, 'm']],
    }),
  });
  const mailboxes = (await response.json()) as { methodResponses: [string, { ids: string[] }, string][] };
  const inbox = mailboxes.methodResponses[0]![1].ids[0]!;
  const emails = await fetch(`${stack.httpUrl}${api}`, {
    method: 'POST',
    headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify({
      using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'],
      methodCalls: [
        ['Email/query', { accountId, filter: { inMailbox: inbox }, limit: 500 }, 'q'],
        [
          'Email/get',
          {
            accountId,
            '#ids': { resultOf: 'q', name: 'Email/query', path: '/ids' },
            properties: ['messageId'],
          },
          'g',
        ],
      ],
    }),
  });
  const result = (await emails.json()) as {
    methodResponses: [string, { list?: { messageId: string[] }[] }, string][];
  };
  return result.methodResponses[1]![1].list!.map((email) => `<${email.messageId[0]!}>`).sort();
}

beforeAll(async () => {
  stack = loadStack();
  admin = adminClient(stack);
  alice = await createMailbox(admin, 'alice', 'example.com');
  bob = await createMailbox(admin, 'bob', 'example.net');
});

afterAll(async () => {
  // beforeAll may fail before both mailboxes exist.
  for (const mailbox of [alice, bob] as (TestMailbox | undefined)[]) {
    if (mailbox) await admin.deleteAccount(mailbox.id);
  }
});

describe('mail server gate', () => {
  it('delivers mail between local mailboxes of different domains', async () => {
    const id = messageId();
    await submissionTransport(stack, alice).sendMail({
      from: alice.address,
      to: bob.address,
      subject: 'Local delivery',
      text: 'Hello from the submission listener.',
      messageId: id,
    });
    const source = await eventually(() =>
      withImap(stack, bob, (client) => fetchByMessageId(client, 'INBOX', id)),
    );
    expect(source).toContain('Hello from the submission listener.');
  });

  it('signs outbound mail with DKIM that verifies against the published keys', async () => {
    const id = messageId();
    await submissionTransport(stack, alice).sendMail({
      from: alice.address,
      to: 'carol@outside.test',
      subject: 'Outbound signing',
      text: 'Signed on the way out.',
      messageId: id,
    });
    const raw = await eventually(() => sinkMessage(stack, id));
    const result = await authenticate(raw, {
      ip: '127.0.0.1',
      helo: 'mail.example.com',
      sender: alice.address,
      mta: 'sink.test',
      resolver: stackResolver(stack) as never,
    });
    const passing = result.dkim.results.filter((entry) => entry.status.result === 'pass');
    expect(passing.map((entry) => entry.signingDomain)).toContain('example.com');
    expect(passing.map((entry) => entry.algo)).toEqual(
      expect.arrayContaining(['rsa-sha256', 'ed25519-sha256']),
    );
    expect(result.dmarc && result.dmarc.status.result).toBe('pass');
  });

  it('records SPF, DKIM and DMARC results of inbound mail in Authentication-Results', async () => {
    const id = messageId();
    const message = rawMessage(
      'Sender <sender@example.org>',
      bob.address,
      id,
      'Inbound authentication',
      'Signed remotely.',
    );
    const signed = await signAs(stack, 'example.org', message);
    await inboundTransport(stack, 'mail.example.org').sendMail({
      envelope: { from: 'sender@example.org', to: [bob.address] },
      raw: signed,
    });
    const source = await eventually(() =>
      withImap(stack, bob, (client) => fetchByMessageId(client, 'INBOX', id)),
    );
    const header = /^Authentication-Results:[\s\S]*?(?=\r?\n\S)/im.exec(source)?.[0] ?? '';
    expect(header).toMatch(/dkim=pass/);
    expect(header).toMatch(/spf=pass/);
    expect(header).toMatch(/dmarc=pass/);
  });

  it('enforces the sender domain DMARC reject policy for a forged sender', async () => {
    const message = rawMessage(
      'Forged <ceo@example.org>',
      bob.address,
      messageId(),
      'Forged sender',
      'Unsigned forgery.',
    );
    const error = (await inboundTransport(stack, 'mail.attacker.test')
      .sendMail({ envelope: { from: 'bounce@attacker.test', to: [bob.address] }, raw: message })
      .catch((reason: unknown) => reason)) as { responseCode: number; response: string };
    expect(error.responseCode).toBe(550);
    expect(error.response).toMatch(/DMARC/);
  });

  it('rejects the EICAR test file during the SMTP transaction', async () => {
    const attempt = inboundTransport(stack, 'mail.example.org').sendMail({
      envelope: { from: 'sender@example.org', to: [bob.address] },
      from: 'sender@example.org',
      to: bob.address,
      subject: 'Invoice',
      text: 'See attachment.',
      attachments: [{ filename: 'eicar.com', content: EICAR }],
      messageId: messageId(),
    });
    await expect(attempt).rejects.toMatchObject({ responseCode: expect.any(Number) as number });
    const error = (await attempt.catch((reason: unknown) => reason)) as {
      responseCode: number;
      response: string;
    };
    expect(error.responseCode).toBeGreaterThanOrEqual(500);
    expect(error.response).toMatch(/infected|virus|eicar/i);
  });

  it('rejects EICAR sent by an authenticated user as well', async () => {
    const attempt = submissionTransport(stack, alice).sendMail({
      from: alice.address,
      to: bob.address,
      subject: 'Outbound malware',
      text: 'attachment',
      attachments: [{ filename: 'eicar.txt', content: EICAR }],
    });
    const error = (await attempt.catch((reason: unknown) => reason)) as { responseCode: number };
    expect(error.responseCode).toBeGreaterThanOrEqual(500);
  });

  it('marks the GTUBE test message as spam', async () => {
    const id = messageId();
    // Stalwart matches GTUBE in the Subject field (crates/spam-filter/src/analysis/subject.rs).
    const message = rawMessage('Sender <sender@example.org>', bob.address, id, GTUBE, 'Buy now.');
    const signed = await signAs(stack, 'example.org', message);
    const attempt = inboundTransport(stack, 'mail.example.org').sendMail({
      envelope: { from: 'sender@example.org', to: [bob.address] },
      raw: signed,
    });
    const outcome = await attempt.then(
      () => 'accepted',
      (error: unknown) => `rejected ${(error as { responseCode: number }).responseCode}`,
    );
    if (outcome === 'accepted') {
      const junk = await eventually(() =>
        withImap(stack, bob, (client) => fetchByMessageId(client, 'Junk Mail', id)),
      );
      expect(junk).toMatch(/^X-Spam-Status: Yes/im);
      expect(junk).toMatch(/GTUBE_TEST/);
    } else {
      expect(outcome).toMatch(/^rejected 5\d\d$/);
    }
  });

  it('shows the same inbox through IMAP, JMAP and POP3', async () => {
    const imapIds = await withImap(stack, bob, async (client) => {
      const lock = await client.getMailboxLock('INBOX');
      try {
        const ids: string[] = [];
        for await (const message of client.fetch('1:*', { envelope: true })) {
          if (message.envelope?.messageId) ids.push(message.envelope.messageId);
        }
        return ids.sort();
      } finally {
        lock.release();
      }
    });
    expect(imapIds.length).toBeGreaterThan(0);
    expect(await jmapMessageIds(bob)).toEqual(imapIds);
    expect(await pop3Count(stack, bob)).toBe(imapIds.length);
  });

  it('rejects mail for a missing local mailbox in the SMTP transaction, so no bounce is ever generated', async () => {
    const id = messageId();
    const attempt = inboundTransport(stack, 'sender.test').sendMail({
      envelope: { from: 'someone@sender.test', to: ['no-such-mailbox@example.com'] },
      raw: rawMessage('someone@sender.test', 'no-such-mailbox@example.com', id, 'ghost', 'nobody lives here'),
    });
    const error = (await attempt.catch((reason: unknown) => reason)) as { responseCode: number; command: string };
    // A refusal at RCPT TO is reported to the sending server in the session; nothing is accepted and bounced later.
    expect(error.responseCode).toBeGreaterThanOrEqual(500);
    expect(error.command).toBe('RCPT TO');
  });

  it('refuses to relay for unauthenticated clients', async () => {
    const attempt = inboundTransport(stack, 'relay-probe.test').sendMail({
      envelope: { from: 'probe@relay-probe.test', to: ['victim@elsewhere.test'] },
      raw: rawMessage('probe@relay-probe.test', 'victim@elsewhere.test', messageId(), 'relay', 'relay test'),
    });
    const error = (await attempt.catch((reason: unknown) => reason)) as { responseCode: number };
    expect(error.responseCode).toBeGreaterThanOrEqual(500);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
