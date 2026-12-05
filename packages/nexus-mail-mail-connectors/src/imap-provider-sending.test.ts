// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/imap-provider-sending.test.ts
// Responsibility:   Implements imap-provider-sending.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ImapFlow, MessageStructureObject } from 'imapflow';
import { createServer } from 'node:net';
import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImapProvider, inspectStructure } from './imap-provider.js';
import type { HostLookup } from './net-guard.js';

interface FakeTransport {
  verify: () => Promise<true>;
  sendMail: (mail: { envelope: { from: string; to: string[] }; raw: Buffer }) => Promise<unknown>;
  close: () => void;
}

// The SMTP transport is replaced, so these tests open no connection to any sending server.
const smtp = vi.hoisted(() => ({
  created: [] as Record<string, unknown>[],
  transport: undefined as unknown as FakeTransport,
}));

vi.mock('nodemailer', () => ({
  createTransport: (options: Record<string, unknown>) => {
    smtp.created.push(options);
    return smtp.transport;
  },
}));

const settings = {
  imap: { host: 'imap.example.pl', port: 993, security: 'tls' as const },
  smtp: { host: 'smtp.example.pl', port: 465, security: 'tls' as const },
  email: 'ala@example.pl',
};
const credentials = { kind: 'password' as const, username: 'ala', password: 'tajne' };
const publicLookup: HostLookup = async () => ['93.184.216.34'];

const message = {
  from: { email: 'ala@example.pl' },
  to: [{ email: 'jan@example.pl' }],
  cc: [{ email: 'ewa@example.pl' }],
  bcc: [{ email: 'ida@example.pl' }],
  subject: 'Temat',
  text: 'Treść',
};

function fakeClient(overrides: Record<string, unknown> = {}) {
  const calls: { method: string; args: unknown[] }[] = [];
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  const record =
    <T>(method: string, result: T) =>
    (...args: unknown[]) => {
      calls.push({ method, args });
      return Promise.resolve(result);
    };
  const client = {
    usable: true,
    on: (event: string, handler: (...args: unknown[]) => unknown) => {
      handlers.set(event, handler);
    },
    connect: record('connect', undefined),
    logout: record('logout', undefined),
    close: () => undefined,
    noop: record('noop', undefined),
    list: record('list', [
      { path: 'INBOX', name: 'INBOX', flags: new Set<string>() },
      { path: 'Sent', name: 'Sent', flags: new Set<string>(), specialUse: '\\Sent' },
    ]),
    getMailboxLock: async (path: string) => ({ path, release: () => undefined }),
    search: record('search', [1, 2]),
    fetchAll: record('fetchAll', []),
    fetchOne: record('fetchOne', false),
    download: record('download', { meta: {}, content: undefined }),
    append: record('append', {}),
    ...overrides,
  };
  return { client, calls, handlers };
}

function provider(overrides: Record<string, unknown> = {}, extra: { report?: (event: string) => void } = {}) {
  const { client, calls, handlers } = fakeClient(overrides);
  return {
    calls,
    handlers,
    imap: new ImapProvider({
      settings,
      credentials,
      lookup: publicLookup,
      ...extra,
      createClient: () => client as unknown as ImapFlow,
    }),
  };
}

beforeEach(() => {
  smtp.created.length = 0;
  smtp.transport = {
    verify: () => Promise.resolve(true),
    sendMail: () => Promise.resolve({}),
    close: vi.fn(),
  };
});

describe('ImapProvider verifying the login', () => {
  it('checks the mailbox connection and the sending server and closes the transport', async () => {
    const { imap, calls } = provider();
    await imap.verify();
    expect(calls.map((call) => call.method)).toEqual(['connect', 'noop']);
    expect(smtp.created[0]).toMatchObject({
      host: '93.184.216.34',
      port: 465,
      secure: true,
      requireTLS: false,
      auth: { user: 'ala', pass: 'tajne' },
      tls: { servername: 'smtp.example.pl' },
    });
    expect(smtp.transport.close).toHaveBeenCalledOnce();
  });

  it('requires TLS upgrade for a sending server on STARTTLS', async () => {
    const { imap } = provider();
    const starttls = new ImapProvider({
      settings: { ...settings, smtp: { ...settings.smtp, port: 587, security: 'starttls' } },
      credentials,
      lookup: publicLookup,
      createClient: () => fakeClient().client as unknown as ImapFlow,
    });
    await starttls.verify();
    expect(smtp.created[0]).toMatchObject({ port: 587, secure: false, requireTLS: true });
    await imap.close();
  });

  it.each([
    ['EAUTH', 'auth'],
    ['ECONNECTION', 'unreachable'],
    [undefined, 'unreachable'],
  ])('maps the failure %s of the sending server to %s', async (code, expected) => {
    smtp.transport.verify = () => Promise.reject(Object.assign(new Error('smtp'), code ? { code } : {}));
    const { imap } = provider();
    await expect(imap.verify()).rejects.toMatchObject({ code: expected });
    expect(smtp.transport.close).toHaveBeenCalledOnce();
  });
});

describe('ImapProvider sending', () => {
  it('sends to every recipient, closes the transport and keeps a copy in the Sent folder', async () => {
    const sent: { envelope: { from: string; to: string[] }; raw: Buffer }[] = [];
    smtp.transport.sendMail = (mail) => {
      sent.push(mail);
      return Promise.resolve({});
    };
    const { imap, calls } = provider();
    await imap.send(message);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.envelope).toEqual({
      from: 'ala@example.pl',
      to: ['jan@example.pl', 'ewa@example.pl', 'ida@example.pl'],
    });
    expect(sent[0]?.raw.toString()).toContain('Subject: Temat');
    expect(smtp.transport.close).toHaveBeenCalledOnce();
    const append = calls.find((call) => call.method === 'append');
    expect(append?.args[0]).toBe('Sent');
    expect(append?.args[2]).toEqual(['\\Seen']);
    expect(Buffer.isBuffer(append?.args[1])).toBe(true);
  });

  it('does not append a copy when the account has no Sent folder', async () => {
    const { imap, calls } = provider({
      list: async () => [{ path: 'INBOX', name: 'INBOX', flags: new Set<string>() }],
    });
    await imap.send(message);
    expect(calls.some((call) => call.method === 'append')).toBe(false);
  });

  it('reports a copy that could not be stored but still counts the message as sent', async () => {
    const report = vi.fn();
    const { imap } = provider(
      {
        list: async () => {
          throw new Error('mailbox gone');
        },
      },
      { report },
    );
    await expect(imap.send(message)).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledWith('sent-copy-failed');
  });

  it('does not need a report callback when the copy fails', async () => {
    const { imap } = provider({
      list: async () => {
        throw new Error('mailbox gone');
      },
    });
    await expect(imap.send(message)).resolves.toBeUndefined();
  });

  it.each([
    ['EAUTH', 'auth'],
    ['EENVELOPE', 'protocol'],
    [undefined, 'protocol'],
  ])('maps the refusal %s of the sending server to %s and stores no copy', async (code, expected) => {
    smtp.transport.sendMail = () => Promise.reject(Object.assign(new Error('smtp'), code ? { code } : {}));
    const { imap, calls } = provider();
    await expect(imap.send(message)).rejects.toMatchObject({ code: expected });
    expect(smtp.transport.close).toHaveBeenCalledOnce();
    expect(calls.some((call) => call.method === 'append')).toBe(false);
  });
});

describe('ImapProvider connections', () => {
  it('ignores errors of the idle connection', async () => {
    const { imap, handlers } = provider();
    await imap.folders().catch(() => undefined);
    expect(handlers.get('error')?.(new Error('socket reset'))).toBeUndefined();
  });

  it('opens a real client when none is injected and reports a server that is not listening', async () => {
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const address = probe.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    await new Promise<void>((resolve) => {
      probe.close(() => {
        resolve();
      });
    });
    const imap = new ImapProvider({
      settings: { ...settings, imap: { host: '127.0.0.1', port, security: 'tls' } },
      credentials,
      referenceServer: { ca: 'CA', servername: 'mail.test' },
    });
    await expect(imap.folders()).rejects.toMatchObject({ code: 'unreachable' });
  });

  it('refuses a literal private address without consulting any resolver', async () => {
    const imap = new ImapProvider({
      settings: { ...settings, imap: { host: '10.0.0.8', port: 993, security: 'tls' } },
      credentials,
    });
    await expect(imap.folders()).rejects.toMatchObject({ code: 'forbidden-host' });
  });
});

describe('ImapProvider answers that leave fields out', () => {
  it('gives no role to folders without a known special use', async () => {
    const { imap } = provider({
      list: async () => [
        { path: 'Projects', name: 'Projects', flags: new Set<string>() },
        { path: 'Starred', name: 'Starred', flags: new Set<string>(), specialUse: '\\Important' },
      ],
    });
    expect(await imap.folders()).toEqual([
      { id: 'Projects', name: 'Projects', role: null, unread: 0, total: 0 },
      { id: 'Starred', name: 'Starred', role: null, unread: 0, total: 0 },
    ]);
  });

  it('returns an empty page when the search finds nothing', async () => {
    const { imap } = provider({ search: async () => false });
    expect(await imap.messages({ folderId: 'INBOX', limit: 5 })).toEqual({ items: [], next: null });
  });

  it('skips a message the server did not return and fills in defaults for sparse ones', async () => {
    const { imap } = provider({
      search: async () => [1, 2, 3],
      fetchAll: async () => [
        { seq: 1, uid: 3, internalDate: 'not a date' },
        {
          seq: 2,
          uid: 1,
          envelope: { subject: 'Temat', from: [{ name: 'Brak adresu' }], to: [{ name: 'Brak adresu' }] },
          flags: new Set(['\\Seen']),
        },
      ],
    });
    const page = await imap.messages({ folderId: 'INBOX', limit: 5 });
    expect(page.items).toEqual([
      {
        id: '3',
        folderId: 'INBOX',
        subject: '',
        from: null,
        to: [],
        receivedAt: '1970-01-01T00:00:00.000Z',
        snippet: '',
        unread: true,
        flagged: false,
        hasAttachments: false,
      },
      {
        id: '1',
        folderId: 'INBOX',
        subject: 'Temat',
        from: null,
        to: [],
        receivedAt: '1970-01-01T00:00:00.000Z',
        snippet: '',
        unread: false,
        flagged: false,
        hasAttachments: false,
      },
    ]);
  });

  it('reads an empty text part and decodes a part that names no charset as UTF-8', async () => {
    const withBodies = (content: Readable | undefined) =>
      provider({
        fetchOne: async () => ({
          seq: 1,
          uid: 1,
          bodyStructure: { type: 'text/plain', part: '1' },
          flags: new Set<string>(),
        }),
        download: async () => ({ meta: {}, content }),
      });
    expect((await withBodies(undefined).imap.message('INBOX', '1')).text).toBe('');
    expect((await withBodies(Readable.from([Buffer.from('Zażółć')])).imap.message('INBOX', '1')).text).toBe(
      'Zażółć',
    );
  });
});

describe('inspectStructure: parts that are neither bodies nor attachments', () => {
  it('skips an embedded message that is not an attachment and a second body of the same kind', () => {
    const root: MessageStructureObject = {
      type: 'multipart/mixed',
      childNodes: [
        { type: 'text/plain', part: '1' },
        { type: 'text/plain', part: '2', parameters: { name: 'notes.txt' } },
        { type: 'message/rfc822', part: '3' },
        { type: 'application/octet-stream', part: '4' },
      ],
    };
    expect(inspectStructure(root)).toEqual({
      text: '1',
      html: null,
      attachments: [{ part: '2', info: { name: 'notes.txt', contentType: 'text/plain', size: 0 } }],
    });
  });

  it('keeps an embedded message that is marked as an attachment', () => {
    expect(
      inspectStructure({ type: 'message/rfc822', part: '1', disposition: 'attachment', size: 7 }).attachments,
    ).toEqual([{ part: '1', info: { name: '', contentType: 'message/rfc822', size: 7 } }]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
