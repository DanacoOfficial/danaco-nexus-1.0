// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/collection.test.ts
// Responsibility:   Implements collection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapMethodError, JmapNetworkError } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import {
  type CollectionBackend,
  CollectionReplica,
  type PullResult,
  type PushBatch,
  type PushResult,
} from './collection.js';
import { MemoryStore } from './store.js';

interface Item {
  id: string;
  title: string;
  rev?: number;
}

class FakeServer implements CollectionBackend<Item> {
  state = 1;
  objects = new Map<string, Item>([
    ['a', { id: 'a', title: 'A' }],
    ['b', { id: 'b', title: 'B' }],
  ]);
  pulls: { since: string | null; known: number }[] = [];
  pushes: PushBatch<Item>[] = [];
  online = true;
  refuse: Record<string, string> = {};
  failPull: Error | null = null;
  pages: PullResult<Item>[] = [];

  pull(since: string | null, known: readonly Item[]): Promise<PullResult<Item>> {
    this.pulls.push({ since, known: known.length });
    if (!this.online) return Promise.reject(new JmapNetworkError(new Error('offline')));
    if (this.failPull && since !== null) {
      const failure = this.failPull;
      this.failPull = null;
      return Promise.reject(failure);
    }
    const scripted = this.pages.shift();
    if (scripted) return Promise.resolve(scripted);
    return Promise.resolve({
      state: `s${String(this.state)}`,
      upserts: [...this.objects.values()],
      removed: [],
      replaceAll: true,
      hasMore: false,
    });
  }

  push(batch: PushBatch<Item>): Promise<PushResult<Item>> {
    this.pushes.push(batch);
    if (!this.online) return Promise.reject(new JmapNetworkError(new Error('offline')));
    const created: Record<string, Item> = {};
    const failures: Record<string, string> = {};
    for (const entry of batch.create) {
      const item = { ...entry.value, id: `srv-${entry.id}` };
      this.objects.set(item.id, item);
      created[entry.id] = item;
    }
    for (const entry of batch.update) {
      const refusal = this.refuse[entry.id];
      if (refusal) failures[entry.id] = refusal;
      else this.objects.set(entry.id, { ...entry.current });
    }
    for (const entry of batch.destroy) this.objects.delete(entry.id);
    return Promise.resolve({ created, failures });
  }
}

function setup(options: { maxAttempts?: number } = {}) {
  const server = new FakeServer();
  const store = new MemoryStore();
  let counter = 0;
  const replica = new CollectionReplica<Item>('CalendarEvent', server, store, {
    now: () => 1_000,
    newId: () => `n${String((counter += 1))}`,
    ...options,
  });
  return { server, store, replica };
}

const titles = async (replica: CollectionReplica<Item>) =>
  (await replica.list()).map((item) => `${item.id}:${item.title}`).sort();

describe('pulling', () => {
  it('stores everything on the first pull and remembers the state', async () => {
    const { replica, server } = setup();
    await replica.sync();
    expect(await titles(replica)).toEqual(['a:A', 'b:B']);
    expect(await replica.state()).toBe('s1');
    expect(server.pulls).toEqual([{ since: null, known: 0 }]);
    expect((await replica.get('a'))?.title).toBe('A');
    expect(await replica.get('zzz')).toBeUndefined();
  });

  it('applies changes since the state: upserts and removals', async () => {
    const { replica, server } = setup();
    await replica.sync();
    server.pages = [
      {
        state: 's2',
        upserts: [
          { id: 'a', title: 'A!' },
          { id: 'c', title: 'C' },
        ],
        removed: ['b'],
        replaceAll: false,
        hasMore: false,
      },
    ];
    await replica.sync();
    expect(await titles(replica)).toEqual(['a:A!', 'c:C']);
    expect(server.pulls[1]).toEqual({ since: 's1', known: 2 });
    expect(await replica.state()).toBe('s2');
  });

  it('follows pages while the server has more', async () => {
    const { replica, server } = setup();
    await replica.sync();
    server.pages = [
      { state: 's2', upserts: [{ id: 'c', title: 'C' }], removed: [], replaceAll: false, hasMore: true },
      { state: 's3', upserts: [{ id: 'd', title: 'D' }], removed: [], replaceAll: false, hasMore: false },
    ];
    await replica.sync();
    expect(await titles(replica)).toEqual(['a:A', 'b:B', 'c:C', 'd:D']);
    expect(await replica.state()).toBe('s3');
  });

  it('starts over when the server cannot describe changes since the state', async () => {
    const { replica, server } = setup();
    await replica.sync();
    server.objects.delete('b');
    server.state = 2;
    server.failPull = new JmapMethodError('CalendarEvent/changes', 'cannotCalculateChanges');
    await replica.sync();
    expect(await titles(replica)).toEqual(['a:A']);
    expect(server.pulls.map((pull) => pull.since)).toEqual([null, 's1', null]);
  });

  it('passes on other failures', async () => {
    const { replica, server } = setup();
    await replica.sync();
    server.failPull = new JmapMethodError('CalendarEvent/changes', 'serverFail');
    await expect(replica.sync()).rejects.toThrow('serverFail');
    server.online = false;
    await expect(replica.sync()).rejects.toBeInstanceOf(JmapNetworkError);
  });
});

describe('local changes', () => {
  it('shows a new object at once and sends it with the first flush, replacing the local id', async () => {
    const { replica, server } = setup();
    await replica.sync();
    const created = await replica.create({ title: 'Nowy' });
    expect(created.id).toBe('n1');
    expect(await replica.pendingCount()).toBe(1);
    await replica.update(created.id, { title: 'Nowy 2' });
    expect(await replica.pendingCount()).toBe(1);
    expect(await replica.flush()).toEqual({ sent: 1, dropped: 0, offline: false });
    expect(await titles(replica)).toEqual(['a:A', 'b:B', 'srv-n1:Nowy 2']);
    expect(server.pushes[0]?.create).toEqual([{ id: 'n1', value: { title: 'Nowy 2' } }]);
    expect(await replica.pendingCount()).toBe(0);
  });

  it('keeps an object created with an id of its own under that id', async () => {
    const { replica } = setup();
    const created = await replica.create({ title: 'Notatka' }, 'stable-id');
    expect(created.id).toBe('stable-id');
    expect((await replica.get('stable-id'))?.title).toBe('Notatka');
  });

  it('merges several updates of one object into one patch', async () => {
    const { replica, server } = setup();
    await replica.sync();
    await replica.update('a', { title: 'A1' });
    await replica.update('a', { title: 'A2', rev: 5 });
    await replica.update('missing', { title: 'nic' });
    await replica.flush();
    expect(server.pushes[0]?.update).toEqual([
      { id: 'a', patch: { title: 'A2', rev: 5 }, current: { id: 'a', title: 'A2', rev: 5 } },
    ]);
  });

  it('sends a removal with the removed object, and forgets a removed object that was never sent', async () => {
    const { replica, server } = setup();
    await replica.sync();
    await replica.remove('b');
    const draft = await replica.create({ title: 'Tymczasowy' });
    await replica.remove(draft.id);
    expect(await replica.pendingCount()).toBe(1);
    await replica.flush();
    expect(server.pushes[0]).toEqual({
      create: [],
      update: [],
      destroy: [{ id: 'b', current: { id: 'b', title: 'B' } }],
    });
    expect([...server.objects.keys()]).toEqual(['a']);
  });

  it('leaves the queue alone while offline and sends it later', async () => {
    const { replica, server } = setup();
    await replica.sync();
    await replica.update('a', { title: 'Offline' });
    server.online = false;
    expect(await replica.flush()).toEqual({ sent: 0, dropped: 0, offline: true });
    expect(await replica.pendingCount()).toBe(1);
    server.online = true;
    expect(await replica.flush()).toEqual({ sent: 1, dropped: 0, offline: false });
    expect(server.objects.get('a')?.title).toBe('Offline');
    expect(await replica.flush()).toEqual({ sent: 0, dropped: 0, offline: false });
  });

  it('lays unacknowledged changes on top of the server copy after a pull', async () => {
    const { replica, server } = setup();
    await replica.sync();
    await replica.update('a', { title: 'Lokalnie' });
    await replica.remove('b');
    const draft = await replica.create({ title: 'Czeka' });
    server.pages = [
      {
        state: 's2',
        upserts: [
          { id: 'a', title: 'Z serwera', rev: 2 },
          { id: 'b', title: 'B2' },
        ],
        removed: [],
        replaceAll: false,
        hasMore: false,
      },
    ];
    await replica.sync();
    expect(await titles(replica)).toEqual(['a:Lokalnie', `${draft.id}:Czeka`]);
    expect((await replica.get('a'))?.rev).toBe(2);
  });

  it('keeps objects waiting for creation when a full pull replaces the rest', async () => {
    const { replica } = setup();
    await replica.sync();
    const draft = await replica.create({ title: 'Czeka' });
    await replica.sync();
    expect((await replica.list()).map((item) => item.id).sort()).toEqual([draft.id, 'a', 'b'].sort());
  });
});

describe('refused changes', () => {
  it('retries a refused change and drops it after the allowed attempts, restoring the server copy', async () => {
    const { replica, server } = setup({ maxAttempts: 2 });
    await replica.sync();
    server.refuse['a'] = 'forbidden';
    await replica.update('a', { title: 'Nie wolno' });
    expect(await replica.flush()).toEqual({ sent: 0, dropped: 0, offline: false });
    expect(await replica.pendingCount()).toBe(1);
    expect(await replica.flush()).toEqual({ sent: 0, dropped: 1, offline: false });
    expect(await replica.pendingCount()).toBe(0);
    expect((await replica.get('a'))?.title).toBe('A');
    expect(replica.takeRejections()).toEqual([{ objectId: 'a', reason: 'forbidden' }]);
    expect(replica.takeRejections()).toEqual([]);
  });

  it('drops a change to an object that is gone from the server at once', async () => {
    const { replica, server } = setup();
    await replica.sync();
    server.refuse['a'] = 'notFound';
    await replica.update('a', { title: 'Za późno' });
    expect(await replica.flush()).toEqual({ sent: 0, dropped: 1, offline: false });
    expect(replica.takeRejections()).toEqual([{ objectId: 'a', reason: 'notFound' }]);
  });

  it('treats a method error of the whole request as a refusal of each object in it', async () => {
    const { replica, server } = setup({ maxAttempts: 1 });
    await replica.sync();
    server.push = () => Promise.reject(new JmapMethodError('CalendarEvent/set', 'overQuota'));
    await replica.update('a', { title: 'x' });
    expect(await replica.flush()).toEqual({ sent: 0, dropped: 1, offline: false });
    expect(replica.takeRejections()[0]?.reason).toBe('overQuota');
  });

  it('passes on failures that are not JMAP errors', async () => {
    const { replica, server } = setup();
    await replica.sync();
    server.push = () => Promise.reject(new Error('bug'));
    await replica.update('a', { title: 'x' });
    await expect(replica.flush()).rejects.toThrow('bug');
  });

  it('forgets changes to objects that vanished locally', async () => {
    const { replica, store } = setup();
    await replica.sync();
    await replica.update('a', { title: 'x' });
    await store.remove('CalendarEvent', ['a']);
    expect(await replica.flush()).toEqual({ sent: 0, dropped: 0, offline: false });
    expect(await replica.pendingCount()).toBe(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
