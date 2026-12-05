// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/indexeddb.ts
// Responsibility:   Implements indexeddb.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { DataType, PendingOperation, Store, StoredObject } from './store.js';

const VERSION = 1;
const OBJECTS = 'objects';
const STATES = 'states';
const QUEUE = 'queue';

function request<T>(operation: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => {
      resolve(operation.result);
    };
    operation.onerror = () => {
      reject(new Error('IndexedDB request failed', { cause: operation.error }));
    };
  });
}

/** A failed request aborts its transaction, so the abort event covers every failure. */
function done(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onabort = () => {
      reject(new Error('IndexedDB transaction aborted', { cause: transaction.error }));
    };
  });
}

/**
 * Browser replica (web app and the desktop WebView). One database per account — the name includes the
 * account id — so signing out removes exactly that account's data with `deleteDatabase`.
 * Objects are keyed by `[type, id]`; an index on `type` lists one data type.
 */
export class IndexedDbStore implements Store {
  private constructor(private readonly db: IDBDatabase) {}

  static databaseName(accountId: string): string {
    return `nexus-mail:${accountId}`;
  }

  static async open(factory: IDBFactory, accountId: string): Promise<IndexedDbStore> {
    const opening = factory.open(IndexedDbStore.databaseName(accountId), VERSION);
    opening.onupgradeneeded = () => {
      const db = opening.result;
      const objects = db.createObjectStore(OBJECTS, { keyPath: ['type', 'object.id'] });
      objects.createIndex('type', 'type');
      db.createObjectStore(STATES, { keyPath: 'type' });
      db.createObjectStore(QUEUE, { keyPath: 'id' });
    };
    return new IndexedDbStore(await request(opening));
  }

  close(): void {
    this.db.close();
  }

  async state(type: DataType): Promise<string | null> {
    const row = (await request(this.db.transaction(STATES).objectStore(STATES).get(type))) as
      { state: string | null } | undefined;
    return row?.state ?? null;
  }

  async setState(type: DataType, state: string | null): Promise<void> {
    const transaction = this.db.transaction(STATES, 'readwrite');
    transaction.objectStore(STATES).put({ type, state });
    await done(transaction);
  }

  async get(type: DataType, id: string): Promise<StoredObject | undefined> {
    const row = (await request(this.db.transaction(OBJECTS).objectStore(OBJECTS).get([type, id]))) as
      { object: StoredObject } | undefined;
    return row?.object;
  }

  async all(type: DataType): Promise<StoredObject[]> {
    const rows = (await request(
      this.db.transaction(OBJECTS).objectStore(OBJECTS).index('type').getAll(type),
    )) as { object: StoredObject }[];
    return rows.map((row) => row.object);
  }

  async put(type: DataType, objects: readonly StoredObject[]): Promise<void> {
    const transaction = this.db.transaction(OBJECTS, 'readwrite');
    const store = transaction.objectStore(OBJECTS);
    for (const object of objects) store.put({ type, object });
    await done(transaction);
  }

  async remove(type: DataType, ids: readonly string[]): Promise<void> {
    const transaction = this.db.transaction(OBJECTS, 'readwrite');
    const store = transaction.objectStore(OBJECTS);
    for (const id of ids) store.delete([type, id]);
    await done(transaction);
  }

  async clear(type: DataType): Promise<void> {
    const transaction = this.db.transaction([OBJECTS, STATES], 'readwrite');
    const keys = await request(transaction.objectStore(OBJECTS).index('type').getAllKeys(type));
    for (const key of keys) transaction.objectStore(OBJECTS).delete(key);
    transaction.objectStore(STATES).put({ type, state: null });
    await done(transaction);
  }

  async enqueue(operation: PendingOperation): Promise<void> {
    const transaction = this.db.transaction(QUEUE, 'readwrite');
    transaction.objectStore(QUEUE).put(operation);
    await done(transaction);
  }

  async pending(): Promise<PendingOperation[]> {
    const rows = (await request(
      this.db.transaction(QUEUE).objectStore(QUEUE).getAll(),
    )) as PendingOperation[];
    return rows.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id, undefined, { numeric: true }));
  }

  async complete(operationId: string): Promise<void> {
    const transaction = this.db.transaction(QUEUE, 'readwrite');
    transaction.objectStore(QUEUE).delete(operationId);
    await done(transaction);
  }

  async retry(operationId: string): Promise<void> {
    const transaction = this.db.transaction(QUEUE, 'readwrite');
    const store = transaction.objectStore(QUEUE);
    const operation = (await request(store.get(operationId))) as PendingOperation | undefined;
    if (operation) store.put({ ...operation, attempts: operation.attempts + 1 });
    await done(transaction);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
