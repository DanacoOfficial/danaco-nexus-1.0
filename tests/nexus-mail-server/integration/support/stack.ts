// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-server/integration/support/stack.ts
// Responsibility:   Implements stack.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import tls from 'node:tls';
import { queryDns, type DnsRecord } from '@nexus-mail/dns-zone';
import { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { ImapFlow } from 'imapflow';
import { dkimSign } from 'mailauth/lib/dkim/sign.js';
import nodemailer from 'nodemailer';

/** Settings of the running local stack written by `scripts/dev-stack.sh up`. */
export interface Stack {
  run: string;
  httpUrl: string;
  smtpPort: number;
  submissionsPort: number;
  submissionPort: number;
  imapsPort: number;
  pop3sPort: number;
  sinkHttpUrl: string;
  dns: { host: string; port: number };
  ca: Buffer;
  adminUser: string;
  adminPassword: string;
}

export function loadStack(): Stack {
  const run = process.env['DANACO_NEXUS_1_STACK_RUN'] ?? join(import.meta.dirname, '../../../.run');
  const file = join(run, 'stack.env');
  if (!existsSync(file))
    throw new Error(`Local stack is not running: ${file} missing (scripts/dev-stack.sh up)`);
  const values = Object.fromEntries(
    readFileSync(file, 'utf8')
      .split('\n')
      .filter((line) => line.includes('='))
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  );
  const [dnsHost, dnsPort] = String(values['DEV_DNS']).split(':');
  return {
    run,
    httpUrl: values['STALWART_HTTP_URL']!,
    smtpPort: Number(values['STALWART_SMTP_PORT']),
    submissionsPort: Number(values['STALWART_SUBMISSIONS_PORT']),
    submissionPort: Number(values['STALWART_SUBMISSION_PORT']),
    imapsPort: Number(values['STALWART_IMAPS_PORT']),
    pop3sPort: Number(values['STALWART_POP3S_PORT']),
    sinkHttpUrl: values['SINK_HTTP_URL']!,
    dns: { host: dnsHost!, port: Number(dnsPort) },
    ca: readFileSync(values['TLS_CA']!),
    adminUser: values['STALWART_ADMIN_USER']!,
    adminPassword: readFileSync(join(run, 'secrets/admin'), 'utf8').trim(),
  };
}

export function adminClient(stack: Stack): StalwartAdminClient {
  return new StalwartAdminClient({
    baseUrl: stack.httpUrl,
    auth: { type: 'basic', username: stack.adminUser, password: stack.adminPassword },
  });
}

export interface TestMailbox {
  id: string;
  address: string;
  password: string;
}

/** Creates a mailbox with a random name; the caller deletes it after the test. */
export async function createMailbox(
  admin: StalwartAdminClient,
  prefix: string,
  domain: string,
): Promise<TestMailbox> {
  const name = `${prefix}-${randomBytes(4).toString('hex')}`;
  const password = `Pw-${randomBytes(12).toString('hex')}`;
  const id = await admin.createUser({ name, domain, password, quotaBytes: 200 * 1024 * 1024 });
  return { id, address: `${name}@${domain}`, password };
}

export function submissionTransport(stack: Stack, mailbox: TestMailbox) {
  return nodemailer.createTransport({
    host: '127.0.0.1',
    port: stack.submissionsPort,
    secure: true,
    auth: { user: mailbox.address, pass: mailbox.password },
    tls: { ca: stack.ca, servername: 'mail.example.com' },
  });
}

/** An SMTP client acting as a remote MTA delivering to the MX listener. */
export function inboundTransport(stack: Stack, helo: string) {
  return nodemailer.createTransport({
    host: '127.0.0.1',
    port: stack.smtpPort,
    secure: false,
    name: helo,
    tls: { ca: stack.ca, servername: 'mail.example.com' },
  });
}

export async function withImap<T>(
  stack: Stack,
  mailbox: TestMailbox,
  action: (client: ImapFlow) => Promise<T>,
): Promise<T> {
  const client = new ImapFlow({
    host: '127.0.0.1',
    port: stack.imapsPort,
    secure: true,
    auth: { user: mailbox.address, pass: mailbox.password },
    tls: { ca: stack.ca, servername: 'mail.example.com' },
    logger: false,
  });
  await client.connect();
  try {
    return await action(client);
  } finally {
    await client.logout();
  }
}

export async function eventually<T>(
  action: () => Promise<T | undefined>,
  timeoutMs = 20_000,
  intervalMs = 250,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const value = await action();
      if (value !== undefined) return value;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(
    `condition not met within ${timeoutMs} ms${lastError instanceof Error ? `: ${lastError.message}` : ''}`,
  );
}

/** Finds a message by Message-ID in a mailbox folder and returns its raw source. */
export async function fetchByMessageId(
  client: ImapFlow,
  folder: string,
  messageId: string,
): Promise<string | undefined> {
  const lock = await client.getMailboxLock(folder);
  try {
    const status = client.mailbox;
    if (!status || status.exists === 0) return undefined;
    for await (const message of client.fetch('1:*', { envelope: true, source: true })) {
      if (message.envelope?.messageId === messageId) return message.source?.toString('utf8');
    }
    return undefined;
  } finally {
    lock.release();
  }
}

/** DNS resolver with the `dns.promises.resolve` shape, backed by the stack's authoritative test server. */
export function stackResolver(stack: Stack) {
  return async (name: string, type = 'A'): Promise<unknown[]> => {
    const records: DnsRecord[] = await queryDns(stack.dns, name, type as DnsRecord['type']);
    if (records.length === 0) {
      const error = new Error(`queryDns ENOTFOUND ${name}`) as Error & { code: string };
      error.code = 'ENOTFOUND';
      throw error;
    }
    return records.map((record) => {
      switch (record.type) {
        case 'TXT':
          return [record.text];
        case 'MX':
          return { exchange: record.exchange.replace(/\.$/, ''), priority: record.priority };
        case 'A':
        case 'AAAA':
          return record.address;
        case 'CNAME':
          return record.target.replace(/\.$/, '');
        default:
          return record;
      }
    });
  };
}

/** Reads the raw message the relay sink received for a Message-ID. */
export async function sinkMessage(stack: Stack, messageId: string): Promise<string | undefined> {
  const search = await fetch(
    `${stack.sinkHttpUrl}/api/v1/search?query=${encodeURIComponent(`message-id:"${messageId.replace(/[<>]/g, '')}"`)}`,
  );
  const result = (await search.json()) as { messages?: { ID: string }[] };
  const id = result.messages?.[0]?.ID;
  if (!id) return undefined;
  return (await fetch(`${stack.sinkHttpUrl}/api/v1/message/${id}/raw`)).text();
}

/** Minimal POP3 client over implicit TLS: returns the message count reported by STAT. */
export async function pop3Count(stack: Stack, mailbox: TestMailbox): Promise<number> {
  const socket = tls.connect({
    host: '127.0.0.1',
    port: stack.pop3sPort,
    ca: stack.ca,
    servername: 'mail.example.com',
  });
  const lines: string[] = [];
  let buffer = '';
  const next = () =>
    new Promise<string>((resolve, reject) => {
      const take = () => {
        const line = lines.shift();
        if (line !== undefined) resolve(line);
        else setTimeout(take, 10);
      };
      socket.once('error', reject);
      take();
    });
  socket.on('data', (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let index;
    while ((index = buffer.indexOf('\r\n')) >= 0) {
      lines.push(buffer.slice(0, index));
      buffer = buffer.slice(index + 2);
    }
  });
  const command = async (text: string) => {
    socket.write(`${text}\r\n`);
    const reply = await next();
    if (!reply.startsWith('+OK')) throw new Error(`POP3 ${text.split(' ')[0]}: ${reply}`);
    return reply;
  };
  await next();
  await command(`USER ${mailbox.address}`);
  await command(`PASS ${mailbox.password}`);
  const stat = await command('STAT');
  await command('QUIT');
  socket.end();
  return Number(stat.split(' ')[1]);
}

/**
 * Signs a message with the DKIM key of a test domain held in the stack directory. The published type
 * definitions of mailauth describe a single-signature form the runtime does not accept; the runtime API
 * (README, "DKIM Signing") takes `signatureData`.
 */
export async function signAs(stack: Stack, domain: string, message: string): Promise<string> {
  const privateKey = readFileSync(join(stack.run, 'dkim', domain, 'rsa.key'));
  const options = { signatureData: [{ signingDomain: domain, selector: 'r202609', privateKey }] };
  const result = (await dkimSign(message, options as unknown as Parameters<typeof dkimSign>[1])) as {
    signatures: string;
    errors: unknown[];
  };
  if (result.errors.length > 0) throw new Error(`DKIM signing failed for ${domain}`);
  return result.signatures + message;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
