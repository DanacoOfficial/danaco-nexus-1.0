import { randomBytes } from 'node:crypto';
import { createServer, type Server, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { call as jmap, MAIL, openSession } from './support/jmap.js';
import {
  adminClient,
  createMailbox,
  eventually,
  loadStack,
  submissionTransport,
  type Stack,
  type TestMailbox,
} from './support/stack.js';

/**
 * Retries and bounces of the outgoing queue against a double of the destination server (ADR-0033, mail server phase: queues with
 * retries, backoff and DSN). The double is an SMTP server on a local port that refuses the recipient with the code
 * of the test and records what it was asked. Mail for the domain `refuses.test` is sent to it through a route added
 * for the test; the outbound strategy is restored afterwards, so the rest of the stack keeps relaying to the sink.
 */
const DOMAIN = 'refuses.test';

interface Double {
  server: Server;
  port: number;
  recipients: string[];
  /** Reply to `RCPT TO`; changed per test. */
  rcptReply: string;
  connections: number;
}

function startDouble(): Promise<Double> {
  const state = { recipients: [] as string[], rcptReply: '451 4.7.1 try again later', connections: 0 };
  const server = createServer((socket: Socket) => {
    state.connections += 1;
    socket.setEncoding('utf8');
    socket.write('220 double.test ESMTP\r\n');
    let buffer = '';
    socket.on('data', (chunk: string) => {
      buffer += chunk;
      let end: number;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const verb = line.slice(0, 4).toUpperCase();
        if (verb === 'EHLO' || verb === 'HELO') socket.write('250 double.test\r\n');
        else if (verb === 'MAIL') socket.write('250 2.1.0 ok\r\n');
        else if (verb === 'RCPT') {
          state.recipients.push(line.slice(line.indexOf('<') + 1, line.indexOf('>')).toLowerCase());
          socket.write(`${double.rcptReply}\r\n`);
        } else if (verb === 'QUIT') {
          socket.write('221 2.0.0 bye\r\n');
          socket.end();
        } else socket.write('502 5.5.1 not offered\r\n');
      }
    });
    socket.on('error', () => undefined);
  });
  const double: Double = {
    server,
    port: 0,
    recipients: state.recipients,
    get rcptReply() {
      return state.rcptReply;
    },
    set rcptReply(value: string) {
      state.rcptReply = value;
    },
    get connections() {
      return state.connections;
    },
  };
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      double.port = (server.address() as AddressInfo).port;
      resolve(double);
    });
  });
}

describe('delivery failures with Stalwart', () => {
  const stack: Stack = loadStack();
  let admin: StalwartAdminClient;
  let sender: TestMailbox;
  let double: Double;
  let routeId: string;
  let original: { else: string; match: Record<string, { if: string; then: string }> };

  const control = async (path: string) => {
    // The queue as the mail server reports it (the control plane lists the same messages).
    const messages = await admin.queuedMessages();
    return messages.find((message) => JSON.stringify(message.recipients).includes(path));
  };

  const sendTo = async (recipient: string) => {
    const info = await submissionTransport(stack, sender).sendMail({
      from: sender.address,
      to: recipient,
      subject: 'Delivery failure probe',
      text: 'This message cannot be delivered.',
    });
    return info.messageId;
  };

  beforeAll(async () => {
    admin = adminClient(stack);
    sender = await createMailbox(admin, 'failure-sender', 'example.com');
    double = await startDouble();
    routeId = (
      await admin.create('x:MtaRoute', {
        '@type': 'Relay',
        name: `double-${randomBytes(3).toString('hex')}`,
        address: '127.0.0.1',
        port: double.port,
        protocol: 'smtp',
        implicitTls: false,
        allowInvalidCerts: true,
        authUsername: null,
        authSecret: { '@type': 'None' },
        description: 'Test double of a destination server',
      })
    ).id;
    const strategy = await admin.singleton('x:MtaOutboundStrategy');
    original = strategy['route'] as typeof original;
    const name = (await admin.get('x:MtaRoute', [routeId]))[0]?.['name'] as string;
    await admin.update('x:MtaOutboundStrategy', 'singleton', {
      route: {
        else: original.else,
        match: {
          '0': { if: `rcpt_domain == '${DOMAIN}'`, then: `'${name}'` },
          ...Object.fromEntries(Object.values(original.match).map((rule, index) => [String(index + 1), rule])),
        },
      },
    });
    await admin.reloadSettings();
  });

  afterAll(async () => {
    await admin.update('x:MtaOutboundStrategy', 'singleton', { route: original });
    await admin.reloadSettings();
    await admin.destroy('x:MtaRoute', [routeId]);
    await admin.deleteAccount(sender.id);
    await new Promise((resolve) => double.server.close(resolve));
  });

  afterEach(() => {
    double.rcptReply = '451 4.7.1 try again later';
  });

  it('keeps a message the destination defers in the queue with a time of the next attempt, not a bounce', async () => {
    const recipient = `later-${randomBytes(3).toString('hex')}@${DOMAIN}`;
    await sendTo(recipient);
    const entry = await eventually(async () => {
      const found = await control(recipient);
      return found?.nextRetry ? found : undefined;
    });
    expect(double.recipients).toContain(recipient);
    // The retry is scheduled in the future (the first backoff step), so the message is neither lost nor tried in a loop.
    expect(new Date(entry.nextRetry as string).getTime()).toBeGreaterThan(Date.now());
    await admin.cancelQueuedMessage(entry.id);
  });

  it('returns a bounce to the sender when the destination refuses for good, and empties the queue', async () => {
    double.rcptReply = '550 5.1.1 no such user';
    const recipient = `gone-${randomBytes(3).toString('hex')}@${DOMAIN}`;
    await sendTo(recipient);
    const session = await openSession(stack, sender);
    const bounce = await eventually(async () => {
      const [query] = await jmap(
        stack,
        session,
        [MAIL],
        [['Email/query', { accountId: session.accountId, filter: { text: recipient }, limit: 5 }, 'q']],
      );
      const ids = (query?.[1]['ids'] as string[] | undefined) ?? [];
      if (ids.length === 0) return undefined;
      const [emails] = await jmap(
        stack,
        session,
        [MAIL],
        [['Email/get', { accountId: session.accountId, ids, properties: ['subject', 'from'] }, 'g']],
      );
      return (emails?.[1]['list'] as { subject: string }[]).find((email) =>
        /delivery|undeliver|failure|returned/i.test(email.subject),
      );
    });
    expect(bounce).toBeDefined();
    expect(await control(recipient)).toBeUndefined();
  });
});
