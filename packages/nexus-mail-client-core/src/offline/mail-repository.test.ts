// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/mail-repository.test.ts
// Responsibility:   Implements mail-repository.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Email, JmapNetworkError, type PageRequest, type QueryResponse } from '@nexus-mail/jmap-client';
import { MemoryStore, type SyncEngine } from '@nexus-mail/sync';
import { describe, expect, it, vi } from 'vitest';
import { engineBodies, MailRepository } from './mail-repository.js';

const mail = (id: string, receivedAt: string, over: Partial<Email> = {}): Email =>
  ({
    id,
    threadId: `t-${id}`,
    receivedAt,
    mailboxIds: { inbox: true },
    keywords: {},
    from: [{ name: null, email: 'ola@example.pl' }],
    to: [],
    subject: `Temat ${id}`,
    preview: '',
    size: 10,
    hasAttachment: false,
    ...over,
  }) as Email;

const page = (ids: string[]): QueryResponse =>
  ({ accountId: 'a1', queryState: 's', canCalculateChanges: true, position: 0, ids, total: ids.length }) as QueryResponse;

async function setup(stored: Email[] = []) {
  const store = new MemoryStore();
  await store.put('Email', stored as never);
  const engine = {
    loadPage: vi.fn<(request: PageRequest) => Promise<QueryResponse>>(),
    cacheBody: vi.fn(() => Promise.resolve()),
    cachedBody: vi.fn(() => Promise.resolve(undefined)),
  };
  const bodies = {
    get: vi.fn<(id: string) => Promise<Email | undefined>>(() => Promise.resolve(undefined)),
    put: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
  };
  const api = { accountId: 'a1', emails: vi.fn(), conversation: vi.fn() };
  const repository = new MailRepository(api as never, engine as unknown as SyncEngine, store, bodies);
  return { repository, store, engine, bodies, api };
}

describe('bodies kept in the replica', () => {
  it('reads and writes through the engine and removes from the store', async () => {
    const store = new MemoryStore();
    const remove = vi.spyOn(store, 'remove');
    const engine = {
      cachedBody: vi.fn(() => Promise.resolve(mail('m1', '2026-11-01T10:00:00Z'))),
      cacheBody: vi.fn(() => Promise.resolve()),
    };
    const bodies = engineBodies(engine, store);
    await expect(bodies.get('m1')).resolves.toMatchObject({ id: 'm1' });
    expect(engine.cachedBody).toHaveBeenCalledWith('m1');
    await bodies.put(mail('m2', '2026-11-01T11:00:00Z'));
    expect(engine.cacheBody).toHaveBeenCalledWith(expect.objectContaining({ id: 'm2' }));
    await bodies.remove(['m1']);
    expect(remove).toHaveBeenCalledWith('EmailBody', ['m1']);
  });
});

describe('search over opened encrypted messages', () => {
  const request = (over: Partial<PageRequest> = {}) => ({ limit: 20, filter: { text: 'umowa' }, ...over }) as PageRequest;

  it('adds the opened encrypted messages whose text matches, newest first', async () => {
    const found = mail('m2', '2026-11-02T10:00:00Z');
    const { repository, store, engine } = await setup([mail('m1', '2026-11-01T10:00:00Z'), found]);
    await repository.protectedIndex.note('m2', 'Treść: umowa o pracę');
    engine.loadPage.mockResolvedValue(page(['m1']));
    const result = await repository.pageSource().page(request());
    expect(result.emails.list.map((email) => email.id)).toEqual(['m2', 'm1']);
    expect(result.query.ids).toEqual(['m2', 'm1']);
    expect(result.query.total).toBe(2);
    expect(await store.get('Email', 'm2')).toBeDefined();
  });

  it('counts from the ids when the server gave no total', async () => {
    const { repository, engine } = await setup([mail('m1', '2026-11-01T10:00:00Z'), mail('m2', '2026-11-02T10:00:00Z')]);
    await repository.protectedIndex.note('m2', 'umowa');
    engine.loadPage.mockResolvedValue({ ...page(['m1']), total: undefined } as unknown as QueryResponse);
    const result = await repository.pageSource().page(request());
    expect(result.query.total).toBe(2);
  });

  it('leaves the answer alone for the pages after the first, and when the search has no words', async () => {
    const { repository, engine } = await setup([mail('m1', '2026-11-01T10:00:00Z'), mail('m2', '2026-11-02T10:00:00Z')]);
    await repository.protectedIndex.note('m2', 'umowa');
    engine.loadPage.mockResolvedValue(page(['m1']));
    expect((await repository.pageSource().page(request({ position: 20 }))).query.ids).toEqual(['m1']);
    expect((await repository.pageSource().page({ limit: 20 } as PageRequest)).query.ids).toEqual(['m1']);
  });

  it('adds nothing that the server already found, that is not in the replica or that does not match the rest of the filter', async () => {
    const { repository, engine } = await setup([
      mail('m1', '2026-11-01T10:00:00Z'),
      mail('m3', '2026-11-03T10:00:00Z', { mailboxIds: { other: true } }),
    ]);
    await repository.protectedIndex.note('m1', 'umowa');
    await repository.protectedIndex.note('m2', 'umowa');
    await repository.protectedIndex.note('m3', 'umowa');
    engine.loadPage.mockResolvedValue(page(['m1']));
    const filter = { operator: 'AND', conditions: [{ text: 'umowa' }, { inMailbox: 'inbox' }] } as never;
    const result = await repository.pageSource().page(request({ filter }));
    expect(result.query.ids).toEqual(['m1']);
  });

  it('leaves the answer alone when nothing in the index matches', async () => {
    const { repository, engine } = await setup([mail('m1', '2026-11-01T10:00:00Z')]);
    await repository.protectedIndex.note('m1', 'coś innego');
    engine.loadPage.mockResolvedValue(page(['m1']));
    const result = await repository.pageSource().page(request());
    expect(result.query.ids).toEqual(['m1']);
  });

  it('searches the replica too when the server cannot be reached', async () => {
    const { repository, engine } = await setup([mail('m1', '2026-11-01T10:00:00Z')]);
    await repository.protectedIndex.note('m1', 'umowa');
    engine.loadPage.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    const result = await repository.pageSource().page(request());
    expect(result.query.ids).toEqual(['m1']);
    expect(repository.online).toBe(false);
  });

  it('collapses threads in the replica and takes the entries of the page asked for', async () => {
    const { repository, engine } = await setup([
      mail('m1', '2026-11-01T10:00:00Z', { threadId: 't' }),
      mail('m2', '2026-11-02T10:00:00Z', { threadId: 't' }),
      mail('m3', '2026-11-03T10:00:00Z'),
    ]);
    engine.loadPage.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    const result = await repository.pageSource().page({ limit: 2, collapseThreads: true, position: 1 } as PageRequest);
    expect(result.query.ids).toEqual(['m2']);
    expect(result.query.total).toBe(2);
  });
});

describe('conversation offline', () => {
  it('lists the opened messages of the thread, oldest first', async () => {
    const { repository, api, bodies } = await setup([
      mail('m1', '2026-11-02T10:00:00Z', { threadId: 't' }),
      mail('m2', '2026-11-01T10:00:00Z', { threadId: 't' }),
      mail('m3', '2026-11-03T10:00:00Z', { threadId: 't' }),
    ]);
    api.conversation.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    bodies.get.mockImplementation((id) => Promise.resolve(id === 'm3' ? undefined : mail(id, id === 'm1' ? '2026-11-02T10:00:00Z' : '2026-11-01T10:00:00Z')));
    const list = await repository.conversation('t');
    expect(list.map((email) => email.id)).toEqual(['m2', 'm1']);
  });

  it('fails when no message of the thread was opened', async () => {
    const { repository, api } = await setup([mail('m1', '2026-11-02T10:00:00Z', { threadId: 't' })]);
    api.conversation.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    await expect(repository.conversation('t')).rejects.toBeInstanceOf(JmapNetworkError);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
