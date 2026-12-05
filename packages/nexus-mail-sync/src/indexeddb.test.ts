// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/indexeddb.test.ts
// Responsibility:   Implements indexeddb.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { IndexedDbStore } from './indexeddb.js';

const operation = (id: string, createdAt: number) => ({
  id,
  type: 'Email' as const,
  objectId: 'e1',
  patch: { 'keywords/$seen': true },
  destroy: false,
  createdAt,
  attempts: 0,
});

describe('IndexedDB store', () => {
  it('keeps objects and states per account and data type', async () => {
    const factory = new IDBFactory();
    const store = await IndexedDbStore.open(factory, 'a1');
    expect(IndexedDbStore.databaseName('a1')).toBe('nexus-mail:a1');
    expect(await store.state('Email')).toBeNull();
    await store.setState('Email', 's1');
    expect(await store.state('Email')).toBe('s1');
    await store.put('Email', [{ id: 'e1', subject: 'a' }, { id: 'e2' }]);
    await store.put('Mailbox', [{ id: 'e1', name: 'same id, other type' }]);
    expect(await store.get('Email', 'e1')).toEqual({ id: 'e1', subject: 'a' });
    expect(await store.get('Email', 'missing')).toBeUndefined();
    expect((await store.all('Email')).map((object) => object.id)).toEqual(['e1', 'e2']);
    await store.remove('Email', ['e2']);
    expect(await store.all('Email')).toHaveLength(1);
    await store.clear('Email');
    expect(await store.all('Email')).toEqual([]);
    expect(await store.state('Email')).toBeNull();
    expect(await store.all('Mailbox')).toHaveLength(1);
    store.close();

    const other = await IndexedDbStore.open(factory, 'a2');
    expect(await other.all('Mailbox')).toEqual([]);
    other.close();
  });

  it('keeps the operation queue in order and counts retries', async () => {
    const store = await IndexedDbStore.open(new IDBFactory(), 'a1');
    await store.enqueue(operation('b', 2));
    await store.enqueue(operation('a', 2));
    await store.enqueue(operation('c', 1));
    expect((await store.pending()).map((entry) => entry.id)).toEqual(['c', 'a', 'b']);
    await store.retry('a');
    await store.retry('missing');
    expect((await store.pending()).find((entry) => entry.id === 'a')?.attempts).toBe(1);
    await store.complete('c');
    expect(await store.pending()).toHaveLength(2);
    store.close();
  });

  it('reports failed requests and aborted transactions', async () => {
    const store = await IndexedDbStore.open(new IDBFactory(), 'a1');
    // Adding the same operation twice violates the key of the queue: the request fails and the
    // transaction aborts.
    await store.enqueue(operation('dup', 1));
    const database = (store as unknown as { db: IDBDatabase }).db;
    const transaction = database.transaction('queue', 'readwrite');
    transaction.objectStore('queue').add(operation('dup', 1));
    const aborted = new Promise((resolve) => {
      transaction.onabort = () => {
        resolve(transaction.error?.name);
      };
    });
    expect(await aborted).toBe('ConstraintError');
    await expect(store.get('Email', {} as never)).rejects.toThrow();
    const failing = (store as unknown as { put: IndexedDbStore['put'] }).put.bind(store);
    await expect(failing('Email', [{ id: {} } as never])).rejects.toThrow();
    store.close();
  });

  it('turns an aborted write into a rejected promise', async () => {
    const store = await IndexedDbStore.open(new IDBFactory(), 'a1');
    await store.enqueue(operation('x', 1));
    const database = (store as unknown as { db: IDBDatabase }).db;
    const originalTransaction = database.transaction.bind(database);
    // The next write transaction fails: every request in it errors, so the transaction aborts.
    database.transaction = ((names: string | string[], mode?: IDBTransactionMode) => {
      const transaction = originalTransaction(names, mode);
      const queue = transaction.objectStore('queue');
      queue.put = (value: unknown) => queue.add(value);
      return transaction;
    }) as IDBDatabase['transaction'];
    await expect(store.enqueue(operation('x', 1))).rejects.toThrow('IndexedDB transaction aborted');
    store.close();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
