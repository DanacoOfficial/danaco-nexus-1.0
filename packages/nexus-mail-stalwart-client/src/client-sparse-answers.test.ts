// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-client/src/client-sparse-answers.test.ts
// Responsibility:   Implements client-sparse-answers.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { StalwartAdminClient } from './client.js';

type Call = [string, Record<string, unknown>, string];
type Answers = Record<string, (args: Record<string, unknown>) => Record<string, unknown>>;

/** JMAP double: answers by method name (an empty object for the methods it does not know) and records the calls. */
function server(answers: Answers) {
  const methods: [string, Record<string, unknown>][] = [];
  const fetchDouble: typeof fetch = (input, init) => {
    if (String(input).endsWith('/jmap/session')) return Promise.resolve(Response.json({}));
    const body = JSON.parse(String(init?.body)) as { methodCalls: Call[] };
    const methodResponses = body.methodCalls.map(([method, args, tag]) => {
      methods.push([method, args]);
      return [method, answers[method]?.(args) ?? {}, tag];
    });
    return Promise.resolve(Response.json({ methodResponses }));
  };
  const admin = new StalwartAdminClient({
    baseUrl: 'http://127.0.0.1:12080',
    auth: { type: 'bearer', token: 't' },
    fetch: fetchDouble,
  });
  return { admin, methods };
}

const NOW = new Date('2026-10-11T12:00:00Z');

/** The folders and messages of an account with a Snoozed folder, parameterised by the messages and the update answer. */
function snoozing(options: {
  messages: { id: string; keywords: Record<string, true> }[];
  update?: Record<string, unknown>;
  roles?: Record<string, string[]>;
}) {
  return server({
    'Mailbox/get': () => ({
      list: [
        { id: 'S', name: 'Snoozed', parentId: null },
        { id: 'I', name: 'Inbox', parentId: null },
      ],
    }),
    'Mailbox/query': () => ({ ids: options.roles?.['inbox'] ?? ['I'] }),
    'Email/query': () => ({ ids: options.messages.map((message) => message.id) }),
    'Email/get': () => ({ list: options.messages }),
    'Email/set': () => options.update ?? {},
  });
}

const due = {
  id: 'm1',
  keywords: { $snoozed: true, '$snooze-20261011T0800Z': true } as Record<string, true>,
};
const dueToo = {
  id: 'm2',
  keywords: { $snoozed: true, '$snooze-20261011T0900Z': true } as Record<string, true>,
};

describe('waking snoozed messages', () => {
  it('does nothing for an account without folders or without a Snoozed folder', async () => {
    const none = server({ 'Mailbox/get': () => ({ list: 'broken' }) });
    expect(await none.admin.wakeSnoozedEmails('a1', NOW, 10)).toBe(0);
    expect(none.methods.map(([method]) => method)).toEqual(['Mailbox/get']);

    const other = server({ 'Mailbox/get': () => ({ list: [{ id: 'I', name: 'Inbox', parentId: null }] }) });
    expect(await other.admin.wakeSnoozedEmails('a1', NOW, 10)).toBe(0);
  });

  it('does nothing for an account that has no Inbox', async () => {
    const { admin, methods } = snoozing({ messages: [due], roles: { inbox: [] } });
    expect(await admin.wakeSnoozedEmails('a1', NOW, 10)).toBe(0);
    expect(methods.some(([method]) => method === 'Email/set')).toBe(false);
  });

  it('sends no update when no snoozed message is due yet', async () => {
    const later = {
      id: 'm3',
      keywords: { $snoozed: true, '$snooze-20261011T2300Z': true } as Record<string, true>,
    };
    const { admin, methods } = snoozing({ messages: [later, { id: 'm4', keywords: {} }] });
    expect(await admin.wakeSnoozedEmails('a1', NOW, 10)).toBe(0);
    expect(methods.some(([method]) => method === 'Email/set')).toBe(false);
  });

  it('counts only the messages it moved when one vanished meanwhile', async () => {
    const { admin } = snoozing({
      messages: [due, dueToo],
      update: { notUpdated: { m2: { type: 'notFound' } } },
    });
    expect(await admin.wakeSnoozedEmails('a1', NOW, 10)).toBe(1);
  });

  it('reports a message the server refused to move', async () => {
    const { admin } = snoozing({
      messages: [due],
      update: { notUpdated: { m1: { type: 'forbidden', description: 'denied' } } },
    });
    await expect(admin.wakeSnoozedEmails('a1', NOW, 10)).rejects.toThrow('Could not wake message m1 of a1');
  });

  it('ignores a message list the server did not send as a list', async () => {
    const { admin } = server({
      'Mailbox/get': () => ({ list: [{ id: 'S', name: 'Snoozed', parentId: null }] }),
      'Mailbox/query': () => ({ ids: ['I'] }),
      'Email/get': () => ({ list: 'broken' }),
    });
    expect(await admin.wakeSnoozedEmails('a1', NOW, 10)).toBe(0);
  });
});

describe('reading answers that leave fields out', () => {
  it('reads numbers as text and objects as empty text when building folder paths', async () => {
    const { admin } = server({
      'Mailbox/get': () => ({ list: [{ id: 7, name: 42, parentId: {} }, 'broken'] }),
    });
    expect(Object.fromEntries(await admin.folderPaths('a1'))).toEqual({ '7': '42', '': '' });
  });

  it('answers no folders when the server sent no list', async () => {
    const { admin } = server({ 'Mailbox/get': () => ({ list: 'broken' }) });
    expect((await admin.folderPaths('a1')).size).toBe(0);
  });

  it('answers an empty page with a zero total when the server sent neither', async () => {
    const { admin } = server({ 'Email/get': () => ({ list: 'broken' }) });
    expect(await admin.emailPage('a1', 0, 10)).toEqual({ emails: [], total: 0 });
  });

  it('lists no junk when the server sent no list', async () => {
    const { admin } = server({
      'Mailbox/query': () => ({ ids: ['J'] }),
      'Email/get': () => ({ list: 'broken' }),
    });
    expect(await admin.listJunkEmails('a1', 10)).toEqual([]);
  });

  it('describes a junk message with no sender as an empty address', async () => {
    const { admin } = server({
      'Mailbox/query': () => ({ ids: ['J'] }),
      'Email/get': () => ({ list: [{ id: 'e1', from: 'broken' }] }),
    });
    expect(await admin.listJunkEmails('a1', 10)).toEqual([
      { id: 'e1', from: '', subject: '', receivedAt: '', spamScore: null },
    ]);
  });

  it('does not release a message when the server returns no message list', async () => {
    const { admin } = server({ 'Mailbox/query': () => ({ ids: ['J'] }), 'Email/get': () => ({}) });
    await expect(admin.releaseJunkEmail('a1', 'e1')).rejects.toMatchObject({ type: 'notFound', status: 404 });
  });
});

describe('server settings', () => {
  it('sets and clears the automatic emptying of Trash and Junk Mail', async () => {
    const { admin, methods } = server({});
    await admin.setTrashExpungeAfter(2_592_000_000);
    await admin.setTrashExpungeAfter(null);
    expect(methods).toEqual([
      ['x:DataRetention/set', { update: { singleton: { expungeTrashAfter: 2_592_000_000 } } }],
      ['x:DataRetention/set', { update: { singleton: { expungeTrashAfter: null } } }],
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
