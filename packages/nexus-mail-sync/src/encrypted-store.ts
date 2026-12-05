// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/encrypted-store.ts
// Responsibility:   Implements encrypted-store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { DataType, PendingOperation, Store, StoredObject } from './store.js';

/** Seals and opens a text; the key lives in the key store of the system, never next to the data (ADR-0099). */
export interface Sealer {
  seal: (plain: string) => Promise<string>;
  open: (sealed: string) => Promise<string>;
}

const ALL_TYPES: readonly DataType[] = [
  'Mailbox',
  'Email',
  'Thread',
  'Identity',
  'Calendar',
  'CalendarEvent',
  'AddressBook',
  'ContactCard',
  'FileNode',
  'Note',
  'NoteFolder',
  'Directory',
  'CalendarFeed',
  'EmailBody',
  'Outbox',
  'ProtectedText',
];

interface Sealed {
  id: string;
  sealed: string;
}

const isSealed = (value: unknown): value is Sealed =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Sealed).sealed === 'string' &&
  typeof (value as Sealed).id === 'string';

const hasSealedPayload = (payload: unknown): payload is { sealed: string } =>
  typeof payload === 'object' && payload !== null && typeof (payload as { sealed?: unknown }).sealed === 'string';

/**
 * The local copy of the account sealed at rest (R-W2-37): every object and every waiting operation is sealed before it
 * reaches the store below (SQLite on the phone, IndexedDB on the computer), so a copy of the file or the profile gives
 * nothing without the key of the system key store. Only what the store needs to find a row stays open: the data type,
 * the object id and the timestamps of the queue. Rows written before the copy was sealed are still read, and
 * `sealExisting` seals them.
 */
export class EncryptedStore<S extends Store = Store> implements Store {
  constructor(
    readonly inner: S,
    private readonly sealer: Sealer,
  ) {}

  state(type: DataType): Promise<string | null> {
    return this.inner.state(type);
  }

  setState(type: DataType, state: string | null): Promise<void> {
    return this.inner.setState(type, state);
  }

  private async unseal(stored: StoredObject): Promise<StoredObject> {
    if (!isSealed(stored)) return stored;
    return JSON.parse(await this.sealer.open(stored.sealed)) as StoredObject;
  }

  async get(type: DataType, id: string): Promise<StoredObject | undefined> {
    const stored = await this.inner.get(type, id);
    return stored ? this.unseal(stored) : undefined;
  }

  async all(type: DataType): Promise<StoredObject[]> {
    return Promise.all((await this.inner.all(type)).map((stored) => this.unseal(stored)));
  }

  async put(type: DataType, objects: readonly StoredObject[]): Promise<void> {
    if (objects.length === 0) return;
    const sealed = await Promise.all(
      objects.map(async (object): Promise<StoredObject> => ({
        id: object.id,
        sealed: await this.sealer.seal(JSON.stringify(object)),
      })),
    );
    await this.inner.put(type, sealed);
  }

  remove(type: DataType, ids: readonly string[]): Promise<void> {
    return this.inner.remove(type, ids);
  }

  clear(type: DataType): Promise<void> {
    return this.inner.clear(type);
  }

  async enqueue(operation: PendingOperation): Promise<void> {
    const hidden = await this.sealer.seal(JSON.stringify({ patch: operation.patch, payload: operation.payload }));
    await this.inner.enqueue({
      id: operation.id,
      type: operation.type,
      objectId: operation.objectId,
      patch: null,
      destroy: operation.destroy,
      createdAt: operation.createdAt,
      attempts: operation.attempts,
      payload: { sealed: hidden },
    });
  }

  async pending(): Promise<PendingOperation[]> {
    return Promise.all(
      (await this.inner.pending()).map(async (stored): Promise<PendingOperation> => {
        if (!hasSealedPayload(stored.payload)) return stored;
        const hidden = JSON.parse(await this.sealer.open(stored.payload.sealed)) as {
          patch: PendingOperation['patch'];
          payload?: unknown;
        };
        const { payload: _sealed, ...open } = stored;
        return { ...open, patch: hidden.patch, ...(hidden.payload === undefined ? {} : { payload: hidden.payload }) };
      }),
    );
  }

  complete(operationId: string): Promise<void> {
    return this.inner.complete(operationId);
  }

  retry(operationId: string): Promise<void> {
    return this.inner.retry(operationId);
  }

  /** Seals what was stored before the copy was sealed. Safe to run again; run once after the sealer is introduced. */
  async sealExisting(types: readonly DataType[] = ALL_TYPES): Promise<void> {
    for (const type of types) {
      const stored = await this.inner.all(type);
      const open = stored.filter((object) => !isSealed(object));
      if (open.length > 0) await this.put(type, open);
    }
    for (const operation of await this.inner.pending()) {
      if (!hasSealedPayload(operation.payload)) await this.enqueue(operation);
    }
  }

  /** Closes the store below when it can be closed (IndexedDB). */
  close(): void {
    (this.inner as { close?: () => void }).close?.();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
