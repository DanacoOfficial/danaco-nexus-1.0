// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/store.ts
// Responsibility:   Implements store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Local replica of the account used by the sync engine. Web implements it on IndexedDB, desktop on
 * the same web storage, mobile on SQLite; `MemoryStore` is the reference implementation and the
 * test double. Every method is atomic on its own.
 */
export type DataType =
  | 'Mailbox'
  | 'Email'
  | 'Thread'
  | 'Identity'
  | 'Calendar'
  | 'CalendarEvent'
  | 'AddressBook'
  | 'ContactCard'
  | 'FileNode'
  | 'Note'
  | 'NoteFolder'
  /** People of the organization's address book, kept for offline completion of recipients. */
  | 'Directory'
  | 'CalendarFeed'
  /** A message opened in full (bodies and attachment list), kept for reading offline. */
  | 'EmailBody'
  /** A message waiting to be sent or saved as a draft (see `Outbox`). */
  | 'Outbox'
  /** The text of an encrypted message the person opened on this device, for the local search (ADR-0096). */
  | 'ProtectedText';

export interface StoredObject {
  id: string;
  [property: string]: unknown;
}

/** A local change waiting for the server; `patch` uses JMAP JSON pointer keys (`keywords/$seen`). */
export interface PendingOperation {
  id: string;
  type: DataType;
  objectId: string;
  patch: Record<string, unknown> | null;
  /** Set for destroy operations. */
  destroy: boolean;
  createdAt: number;
  attempts: number;
  /** Data of operations that are not patches of a server object (outgoing messages). */
  payload?: unknown;
}

export interface Store {
  state(type: DataType): Promise<string | null>;
  setState(type: DataType, state: string | null): Promise<void>;
  get(type: DataType, id: string): Promise<StoredObject | undefined>;
  all(type: DataType): Promise<StoredObject[]>;
  put(type: DataType, objects: readonly StoredObject[]): Promise<void>;
  remove(type: DataType, ids: readonly string[]): Promise<void>;
  clear(type: DataType): Promise<void>;
  enqueue(operation: PendingOperation): Promise<void>;
  pending(): Promise<PendingOperation[]>;
  complete(operationId: string): Promise<void>;
  retry(operationId: string): Promise<void>;
}

export class MemoryStore implements Store {
  private readonly states = new Map<DataType, string | null>();
  private readonly objects = new Map<DataType, Map<string, StoredObject>>();
  private readonly queue: PendingOperation[] = [];

  private table(type: DataType): Map<string, StoredObject> {
    let table = this.objects.get(type);
    if (!table) {
      table = new Map();
      this.objects.set(type, table);
    }
    return table;
  }

  state(type: DataType): Promise<string | null> {
    return Promise.resolve(this.states.get(type) ?? null);
  }

  setState(type: DataType, state: string | null): Promise<void> {
    this.states.set(type, state);
    return Promise.resolve();
  }

  get(type: DataType, id: string): Promise<StoredObject | undefined> {
    const object = this.table(type).get(id);
    return Promise.resolve(object ? structuredClone(object) : undefined);
  }

  all(type: DataType): Promise<StoredObject[]> {
    return Promise.resolve([...this.table(type).values()].map((object) => structuredClone(object)));
  }

  put(type: DataType, objects: readonly StoredObject[]): Promise<void> {
    const table = this.table(type);
    for (const object of objects) table.set(object.id, structuredClone(object));
    return Promise.resolve();
  }

  remove(type: DataType, ids: readonly string[]): Promise<void> {
    const table = this.table(type);
    for (const id of ids) table.delete(id);
    return Promise.resolve();
  }

  clear(type: DataType): Promise<void> {
    this.table(type).clear();
    this.states.set(type, null);
    return Promise.resolve();
  }

  enqueue(operation: PendingOperation): Promise<void> {
    // The same id replaces the entry, as `put` does in the IndexedDB store.
    const index = this.queue.findIndex((entry) => entry.id === operation.id);
    if (index >= 0) this.queue.splice(index, 1);
    this.queue.push(structuredClone(operation));
    return Promise.resolve();
  }

  pending(): Promise<PendingOperation[]> {
    return Promise.resolve(
      [...this.queue]
        .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id, undefined, { numeric: true }))
        .map((operation) => structuredClone(operation)),
    );
  }

  complete(operationId: string): Promise<void> {
    const index = this.queue.findIndex((operation) => operation.id === operationId);
    if (index >= 0) this.queue.splice(index, 1);
    return Promise.resolve();
  }

  retry(operationId: string): Promise<void> {
    const operation = this.queue.find((entry) => entry.id === operationId);
    if (operation) operation.attempts += 1;
    return Promise.resolve();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
