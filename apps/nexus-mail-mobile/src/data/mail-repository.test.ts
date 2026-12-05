// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/data/mail-repository.test.ts
// Responsibility:   Implements mail-repository.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, Mailbox, PageRequest } from '@nexus-mail/jmap-client';
import { JmapMethodError, JmapNetworkError } from '@nexus-mail/jmap-client';
import { MailRepository } from '@nexus-mail/client-core';
import { MemoryStore, SyncEngine } from '@nexus-mail/sync';
import { describe, expect, it, vi } from 'vitest';
import { BodyCache } from './body-cache';
import { migrate } from './sqlite-store';
import { memoryDatabase } from './test-database';

const email = (id: string, over: Record<string, unknown> = {}): Email =>
  ({
    id,
    threadId: `t-${id}`,
    mailboxIds: { inbox: true },
    keywords: {},
    from: [{ name: 'Anna', email: 'anna@x.pl' }],
    to: null,
    cc: null,
    bcc: null,
    subject: `Temat ${id}`,
    preview: '',
    receivedAt: `2026-10-0${id}T10:00:00Z`,
    size: 1,
    hasAttachment: false,
    ...over,
  }) as unknown as Email;

const mailbox = { id: 'inbox', name: 'Inbox', role: 'inbox', unreadEmails: 1 } as unknown as Mailbox;

async function setup(options: { offline?: boolean } = {}) {
  const database = memoryDatabase();
  await migrate(database);
  const store = new MemoryStore();
  let offline = options.offline ?? false;
  const down = () => new JmapNetworkError(new Error('offline'));
  const server = [email('1'), email('2'), email('3')];
  const backend = {
    accountId: 'a1',
    mailboxes: vi.fn(() =>
      offline
        ? Promise.reject(down())
        : Promise.resolve({ accountId: 'a1', state: 'm1', list: [mailbox], notFound: [] }),
    ),
    // Once a state is kept, a round asks what changed: nothing, or the connection is down.
    mailboxChanges: vi.fn(() =>
      offline
        ? Promise.reject(down())
        : Promise.resolve({
            accountId: 'a1',
            oldState: 'm1',
            newState: 'm1',
            hasMoreChanges: false,
            created: [],
            updated: [],
            destroyed: [],
          }),
    ),
    emails: vi.fn((ids: readonly string[]) =>
      offline
        ? Promise.reject(down())
        : Promise.resolve({
            accountId: 'a1',
            state: 'e1',
            list: server.filter((item) => ids.includes(item.id)),
            notFound: [],
          }),
    ),
    emailChanges: vi.fn(() =>
      offline
        ? Promise.reject(down())
        : Promise.resolve({
            accountId: 'a1',
            oldState: 'e1',
            newState: 'e1',
            hasMoreChanges: false,
            created: [],
            updated: [],
            destroyed: [],
          }),
    ),
    page: vi.fn((request: PageRequest) =>
      offline
        ? Promise.reject(down())
        : Promise.resolve({
            query: {
              accountId: 'a1',
              queryState: 'q',
              canCalculateChanges: false,
              position: request.position ?? 0,
              ids: server.map((item) => item.id),
              total: 3,
            },
            emails: { accountId: 'a1', state: 'e1', list: server, notFound: [] },
          }),
    ),
    updateEmails: vi.fn(() =>
      offline ? Promise.reject(down()) : Promise.resolve({ updated: {}, notUpdated: null }),
    ),
    destroyEmails: vi.fn(() =>
      offline ? Promise.reject(down()) : Promise.resolve({ destroyed: [], notDestroyed: null }),
    ),
    conversation: vi.fn((threadId: string) =>
      offline ? Promise.reject(down()) : Promise.resolve(server.filter((item) => item.threadId === threadId)),
    ),
  };
  const engine = new SyncEngine(backend as never, store);
  const bodies = new BodyCache(database);
  const repository = new MailRepository(backend, engine, store, bodies);
  return {
    repository,
    store,
    backend,
    goOffline: () => {
      offline = true;
    },
    goOnline: () => {
      offline = false;
    },
  };
}

describe('MailRepository lists', () => {
  it('pages from the server and keeps them in the replica', async () => {
    const { repository, store } = await setup();
    const page = await repository.pageSource().page({ limit: 10, collapseThreads: true });
    expect(page.emails.list.map((item) => item.id)).toEqual(['1', '2', '3']);
    expect(repository.online).toBe(true);
    expect(await store.all('Email')).toHaveLength(3);
  });

  it('answers from the replica when there is no connection, newest first', async () => {
    const { repository, goOffline } = await setup();
    await repository.pageSource().page({ limit: 10 });
    goOffline();
    const page = await repository
      .pageSource()
      .page({ limit: 2, position: 0, filter: { inMailbox: 'inbox' } });
    expect(repository.online).toBe(false);
    expect(page.emails.list.map((item) => item.id)).toEqual(['3', '2']);
    expect(page.query).toMatchObject({ total: 3, ids: ['3', '2'] });
    const search = await repository.pageSource().page({ limit: 10, filter: { subject: 'Temat 1' } });
    expect(search.emails.list.map((item) => item.id)).toEqual(['1']);
  });

  it('collapses threads in the replica and honours the position', async () => {
    const { repository, store, goOffline } = await setup();
    await store.put('Email', [
      email('1', { threadId: 'same' }),
      email('2', { threadId: 'same' }),
      email('3'),
    ] as never);
    goOffline();
    const page = await repository.pageSource().page({ limit: 10, collapseThreads: true });
    expect(page.emails.list.map((item) => item.id)).toEqual(['3', '2']);
    expect((await repository.pageSource().page({ limit: 10, position: 1 })).emails.list).toHaveLength(2);
  });

  it('passes through errors that are not about the connection', async () => {
    const { repository, backend } = await setup();
    backend.page.mockRejectedValueOnce(new JmapMethodError('Email/query', 'serverFail'));
    await expect(repository.pageSource().page({ limit: 10 })).rejects.toBeInstanceOf(JmapMethodError);
  });

  it('lists folders from the server, then from the replica', async () => {
    const { repository, goOffline } = await setup();
    expect((await repository.mailboxes()).map((item) => item.id)).toEqual(['inbox']);
    goOffline();
    expect((await repository.mailboxes()).map((item) => item.id)).toEqual(['inbox']);
    expect(repository.online).toBe(false);
  });
});

describe('MailRepository messages', () => {
  it('keeps opened messages for offline reading', async () => {
    const { repository, goOffline } = await setup();
    expect((await repository.message('1'))?.id).toBe('1');
    goOffline();
    expect((await repository.message('1'))?.subject).toBe('Temat 1');
    await expect(repository.message('2')).rejects.toBeInstanceOf(JmapNetworkError);
  });

  it('returns nothing for a message the server does not have', async () => {
    const { repository } = await setup();
    expect(await repository.message('9')).toBeUndefined();
  });

  it('reads a conversation, and offline the messages opened before', async () => {
    const { repository, goOffline } = await setup();
    await repository.pageSource().page({ limit: 10 });
    expect((await repository.conversation('t-3')).map((item) => item.id)).toEqual(['3']);
    goOffline();
    expect((await repository.conversation('t-3')).map((item) => item.id)).toEqual(['3']);
    await expect(repository.conversation('t-1')).rejects.toBeInstanceOf(JmapNetworkError);
  });
});

describe('MailRepository changes', () => {
  it('applies a change at once and sends it', async () => {
    const { repository, store, backend } = await setup();
    await repository.pageSource().page({ limit: 10 });
    const result = await repository.change({ update: { '1': { 'keywords/$seen': true } }, destroy: [] });
    expect(result).toMatchObject({ sent: 1, offline: false });
    expect(backend.updateEmails).toHaveBeenCalledWith({ '1': { 'keywords/$seen': true } });
    expect(((await store.get('Email', '1')) as unknown as Email).keywords).toEqual({ $seen: true });
  });

  it('queues a change while offline and sends it once the connection is back', async () => {
    const { repository, goOffline, goOnline, backend } = await setup();
    await repository.pageSource().page({ limit: 10 });
    goOffline();
    const result = await repository.change({
      update: { '2': { mailboxIds: { trash: true } } },
      destroy: ['3'],
    });
    expect(result.offline).toBe(true);
    expect(repository.online).toBe(false);
    expect(await repository.pendingChanges()).toBe(2);
    goOnline();
    await repository.flush();
    expect(await repository.pendingChanges()).toBe(0);
    expect(backend.destroyEmails).toHaveBeenCalledWith(['3']);
    expect(repository.online).toBe(true);
  });
});

describe('MailRepository synchronisation', () => {
  it('synchronises folders and messages, and tolerates being offline', async () => {
    const { repository, store, backend, goOffline } = await setup();
    backend.emails.mockResolvedValue({ accountId: 'a1', state: 'e1', list: [], notFound: [] });
    await repository.sync();
    expect(await store.state('Mailbox')).toBe('m1');
    expect(await store.state('Email')).toBe('e1');
    goOffline();
    await expect(repository.sync()).resolves.toBeUndefined();
    // A push that reports a change makes the repository ask the server, which is out of reach; a push without
    // changes asks nothing and so says nothing about the connection.
    await expect(
      repository.onPush({ '@type': 'StateChange', changed: { a1: { Email: 'e2' } } }),
    ).resolves.toBeUndefined();
    expect(repository.online).toBe(false);
  });

  it('reacts to a push that reports a changed state', async () => {
    const { repository, store, backend } = await setup();
    await repository.sync();
    backend.mailboxChanges.mockResolvedValue({
      accountId: 'a1',
      oldState: 'm1',
      newState: 'm2',
      hasMoreChanges: false,
      created: [],
      updated: [],
      destroyed: [],
    });
    await repository.onPush({ '@type': 'StateChange', changed: { a1: { Mailbox: 'm2' } } });
    expect(await store.state('Mailbox')).toBe('m2');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
