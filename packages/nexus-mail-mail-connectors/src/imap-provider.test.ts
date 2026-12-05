// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/imap-provider.test.ts
// Responsibility:   Implements imap-provider.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ImapFlow, MessageStructureObject } from 'imapflow';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { ImapProvider, inspectStructure } from './imap-provider.js';
import type { HostLookup } from './net-guard.js';

const settings = {
  imap: { host: 'imap.example.pl', port: 993, security: 'tls' as const },
  smtp: { host: 'smtp.example.pl', port: 465, security: 'tls' as const },
  email: 'ala@example.pl',
};
const credentials = { kind: 'password' as const, username: 'ala', password: 'tajne' };
const publicLookup = async () => ['93.184.216.34'];

const structure: MessageStructureObject = {
  type: 'multipart/mixed',
  childNodes: [
    {
      type: 'multipart/alternative',
      part: '1',
      childNodes: [
        { type: 'text/plain', part: '1.1', size: 10 },
        { type: 'text/html', part: '1.2', size: 20 },
      ],
    },
    {
      type: 'application/pdf',
      part: '2',
      size: 500,
      disposition: 'attachment',
      dispositionParameters: { filename: 'umowa.pdf' },
    },
  ],
};

function fakeClient(overrides: Record<string, unknown> = {}) {
  const calls: { method: string; args: unknown[] }[] = [];
  const record =
    <T>(method: string, result: T) =>
    (...args: unknown[]) => {
      calls.push({ method, args });
      return Promise.resolve(result);
    };
  const client = {
    usable: true,
    on: () => undefined,
    connect: record('connect', undefined),
    logout: record('logout', undefined),
    close: () => calls.push({ method: 'close', args: [] }),
    noop: record('noop', undefined),
    list: record('list', [
      { path: 'INBOX', name: 'INBOX', flags: new Set<string>(), status: { messages: 12, unseen: 3 } },
      { path: 'Sent', name: 'Sent', flags: new Set<string>(), specialUse: '\\Sent', status: { messages: 4 } },
      { path: 'Trash', name: 'Trash', flags: new Set<string>(), specialUse: '\\Trash' },
      { path: 'Archive', name: 'Archive', flags: new Set<string>(), specialUse: '\\Archive' },
      { path: 'Gone', name: 'Gone', flags: new Set(['\\Noselect']) },
    ]),
    getMailboxLock: async (path: string) => {
      calls.push({ method: 'lock', args: [path] });
      return { path, release: () => calls.push({ method: 'release', args: [path] }) };
    },
    search: record('search', [3, 5, 9, 12]),
    fetchAll: async (range: string) => {
      calls.push({ method: 'fetchAll', args: [range] });
      return range.split(',').map((uid) => ({
        seq: Number(uid),
        uid: Number(uid),
        envelope: {
          subject: `Temat ${uid}`,
          from: [{ name: 'Ala', address: 'ala@example.pl' }],
          to: [{ address: 'jan@example.pl' }],
        },
        flags: new Set(uid === '12' ? ['\\Seen'] : ['\\Flagged']),
        internalDate: new Date('2026-10-11T08:00:00Z'),
        bodyStructure: uid === '9' ? structure : { type: 'text/plain' },
      }));
    },
    fetchOne: async (uid: string) => {
      calls.push({ method: 'fetchOne', args: [uid] });
      if (uid === '404') return false;
      return {
        seq: 1,
        uid: Number(uid),
        envelope: {
          subject: 'Temat',
          messageId: '<id@example.pl>',
          from: [{ address: 'ala@example.pl' }],
          cc: [{ name: 'Ewa', address: 'ewa@example.pl' }],
        },
        flags: new Set<string>(),
        internalDate: '2026-10-11T08:00:00Z',
        bodyStructure: structure,
      };
    },
    download: async (_uid: string, part: string) => ({
      meta: { charset: part === '1.1' ? 'utf-8' : 'bogus-charset' },
      content: Readable.from([Buffer.from(part === '1.1' ? 'Cześć' : '<p>Cześć</p>')]),
    }),
    messageFlagsAdd: record('add', true),
    messageFlagsRemove: record('remove', true),
    messageMove: record('move', {}),
    messageDelete: record('delete', true),
    append: record('append', {}),
    ...overrides,
  };
  return { client, calls };
}

function provider(overrides: Record<string, unknown> = {}, lookup: HostLookup = publicLookup) {
  const { client, calls } = fakeClient(overrides);
  const opened: unknown[] = [];
  return {
    calls,
    opened,
    imap: new ImapProvider({
      settings,
      credentials,
      lookup,
      createClient: (options) => {
        opened.push(options);
        return client as unknown as ImapFlow;
      },
    }),
  };
}

describe('inspectStructure', () => {
  it('finds the bodies and the attachments of a multipart message', () => {
    expect(inspectStructure(structure)).toEqual({
      text: '1.1',
      html: '1.2',
      attachments: [{ part: '2', info: { name: 'umowa.pdf', contentType: 'application/pdf', size: 500 } }],
    });
  });

  it('handles single-part and empty structures', () => {
    expect(inspectStructure({ type: 'text/plain' }).text).toBe('1');
    expect(inspectStructure(undefined)).toEqual({ text: null, html: null, attachments: [] });
    expect(
      inspectStructure({ type: 'image/png', parameters: { name: 'logo.png' } }).attachments[0]?.info.name,
    ).toBe('logo.png');
  });
});

describe('ImapProvider', () => {
  it('connects to the resolved address with the original name for TLS and forces STARTTLS when asked', async () => {
    const { imap, opened } = provider();
    await imap.folders();
    expect(opened[0]).toMatchObject({
      host: '93.184.216.34',
      servername: 'imap.example.pl',
      secure: true,
      doSTARTTLS: false,
      auth: { user: 'ala', pass: 'tajne' },
    });
    const starttls = new ImapProvider({
      settings: { ...settings, imap: { ...settings.imap, port: 143, security: 'starttls' } },
      credentials,
      lookup: publicLookup,
      createClient: (options) => {
        opened.push(options);
        return fakeClient().client as unknown as ImapFlow;
      },
    });
    await starttls.folders();
    expect(opened[1]).toMatchObject({ secure: false, doSTARTTLS: true });
  });

  it('connects to a reference server on a private address and trusts its CA', async () => {
    const opened: unknown[] = [];
    const imap = new ImapProvider({
      settings: { ...settings, imap: { host: '127.0.0.1', port: 12993, security: 'tls' } },
      credentials,
      referenceServer: { ca: 'CA' },
      createClient: (options) => {
        opened.push(options);
        return fakeClient().client as unknown as ImapFlow;
      },
    });
    await imap.folders();
    expect(opened[0]).toMatchObject({ host: '127.0.0.1', tls: { servername: '127.0.0.1', ca: 'CA' } });
  });

  it('refuses a server name that points into the internal network', async () => {
    const { imap } = provider({}, async () => ['10.0.0.8']);
    await expect(imap.folders()).rejects.toMatchObject({ code: 'forbidden-host' });
  });

  it('lists selectable folders with roles and counts', async () => {
    const { imap } = provider();
    expect(await imap.folders()).toEqual([
      { id: 'INBOX', name: 'INBOX', role: 'inbox', unread: 3, total: 12 },
      { id: 'Sent', name: 'Sent', role: 'sent', unread: 0, total: 4 },
      { id: 'Trash', name: 'Trash', role: 'trash', unread: 0, total: 0 },
      { id: 'Archive', name: 'Archive', role: 'archive', unread: 0, total: 0 },
    ]);
  });

  it('returns the newest messages first and a cursor while older ones remain', async () => {
    const { imap, calls } = provider();
    const first = await imap.messages({ folderId: 'INBOX', limit: 2, unreadOnly: true, search: 'umowa' });
    expect(calls.find((call) => call.method === 'search')?.args[0]).toEqual({
      all: true,
      seen: false,
      text: 'umowa',
    });
    expect(first.items.map((item) => item.id)).toEqual(['12', '9']);
    expect(first.next).toBe('9');
    expect(first.items[0]).toMatchObject({
      unread: false,
      flagged: false,
      from: { name: 'Ala', email: 'ala@example.pl' },
    });
    expect(first.items[1]).toMatchObject({ unread: true, flagged: true, hasAttachments: true });
    const second = await imap.messages({ folderId: 'INBOX', limit: 2, cursor: '9' });
    expect(second.items.map((item) => item.id)).toEqual(['5', '3']);
    expect(second.next).toBeNull();
    const end = await imap.messages({ folderId: 'INBOX', limit: 2, cursor: '3' });
    expect(end).toEqual({ items: [], next: null });
    expect(calls.filter((call) => call.method === 'release').length).toBe(
      calls.filter((call) => call.method === 'lock').length,
    );
  });

  it('reads the text and HTML parts, decoding an unknown charset as UTF-8', async () => {
    const { imap } = provider();
    const detail = await imap.message('INBOX', '7');
    expect(detail).toMatchObject({
      id: '7',
      text: 'Cześć',
      html: '<p>Cześć</p>',
      messageId: '<id@example.pl>',
      cc: [{ name: 'Ewa', email: 'ewa@example.pl' }],
      attachments: [{ name: 'umowa.pdf', contentType: 'application/pdf', size: 500 }],
      hasAttachments: true,
      snippet: 'Cześć',
    });
    await expect(imap.message('INBOX', '404')).rejects.toMatchObject({ code: 'not-found' });
  });

  it('derives text from HTML-only messages and tolerates a missing body', async () => {
    const htmlOnly = provider({
      fetchOne: async () => ({
        seq: 1,
        uid: 1,
        bodyStructure: { type: 'text/html', part: '1' },
        flags: new Set<string>(),
      }),
    });
    expect((await htmlOnly.imap.message('INBOX', '1')).text).toBe('Cześć');
    const none = provider({
      fetchOne: async () => ({
        seq: 1,
        uid: 1,
        bodyStructure: { type: 'image/png' },
        flags: new Set<string>(),
      }),
      download: async () => ({ meta: {}, content: undefined }),
    });
    expect(await none.imap.message('INBOX', '1')).toMatchObject({ text: '', html: null });
  });

  it('applies flags and moves by UID', async () => {
    const { imap, calls } = provider();
    for (const action of [
      { type: 'mark-read' },
      { type: 'mark-unread' },
      { type: 'flag' },
      { type: 'unflag' },
      { type: 'move', folderId: 'Projects' },
      { type: 'archive' },
      { type: 'trash' },
    ] as const) {
      await imap.act('INBOX', ['1', '2'], action);
    }
    await imap.act('INBOX', [], { type: 'trash' });
    const methods = calls
      .map((call) => call.method)
      .filter((name) => ['add', 'remove', 'move', 'delete'].includes(name));
    expect(methods).toEqual(['add', 'remove', 'add', 'remove', 'move', 'move', 'move']);
    expect(calls.find((call) => call.method === 'add')?.args).toEqual(['1,2', ['\\Seen'], { uid: true }]);
    expect(calls.filter((call) => call.method === 'move').map((call) => call.args[1])).toEqual([
      'Projects',
      'Archive',
      'Trash',
    ]);
  });

  it('deletes outright when there is no trash folder and refuses to archive without one', async () => {
    const bare = provider({ list: async () => [{ path: 'INBOX', name: 'INBOX', flags: new Set<string>() }] });
    await bare.imap.act('INBOX', ['1'], { type: 'trash' });
    expect(bare.calls.some((call) => call.method === 'delete')).toBe(true);
    await expect(bare.imap.act('INBOX', ['1'], { type: 'archive' })).rejects.toMatchObject({
      code: 'unsupported',
    });
  });

  it('maps server failures to connector errors', async () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ authenticationFailed: true }, 'auth'],
      [{ responseStatus: 'NO' }, 'protocol'],
      [{ code: 'ECONNREFUSED' }, 'unreachable'],
      [{}, 'protocol'],
    ];
    for (const [details, code] of cases) {
      const { imap } = provider({
        connect: async () => {
          throw Object.assign(new Error('x'), details);
        },
      });
      await expect(imap.folders()).rejects.toMatchObject({ code });
    }
    const failing = provider({
      list: async () => {
        throw Object.assign(new Error('x'), { code: 'ETIMEDOUT' });
      },
    });
    await expect(failing.imap.folders()).rejects.toMatchObject({ code: 'unreachable' });
  });

  it('refuses to send or verify through a sending server in the internal network', async () => {
    const { imap } = provider({}, async (host: string) =>
      host.startsWith('smtp') ? ['10.0.0.9'] : ['93.184.216.34'],
    );
    const message = {
      from: { email: 'ala@example.pl' },
      to: [{ email: 'jan@example.pl' }],
      cc: [],
      bcc: [],
      subject: 's',
      text: 't',
    };
    await expect(imap.send(message)).rejects.toMatchObject({ code: 'forbidden-host' });
    await expect(imap.verify()).rejects.toMatchObject({ code: 'forbidden-host' });
  });

  it('logs out and falls back to closing the socket', async () => {
    const closing = provider();
    await closing.imap.folders();
    await closing.imap.close();
    expect(closing.calls.some((call) => call.method === 'logout')).toBe(true);
    await closing.imap.close();
    const broken = provider({
      logout: vi.fn(async () => {
        throw new Error('gone');
      }),
    });
    await broken.imap.folders();
    await broken.imap.close();
    expect(broken.calls.some((call) => call.method === 'close')).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
