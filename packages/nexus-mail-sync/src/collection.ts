// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/collection.ts
// Responsibility:   Implements collection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapMethodError, JmapNetworkError } from '@nexus-mail/jmap-client';
import { applyPatch, mergePatches } from './patch.js';
import type { DataType, PendingOperation, Store, StoredObject } from './store.js';

/** One page of what the server changed since a state, or of everything when `replaceAll` is set. */
export interface PullResult<T> {
  state: string;
  upserts: T[];
  removed: string[];
  replaceAll: boolean;
  hasMore: boolean;
}

/** Local changes to send. Updates and removals carry the object as the person sees it. */
export interface PushBatch<T> {
  create: { id: string; value: Omit<T, 'id'> }[];
  update: { id: string; patch: Record<string, unknown>; current: T }[];
  destroy: { id: string; current: T | undefined }[];
}

export interface PushResult<T> {
  /** Objects the server created, by the local id they were created under. */
  created: Record<string, T>;
  /** Refusals by local id, with the server's reason (`notFound`, `forbidden`, `overQuota`…). */
  failures: Record<string, string>;
}

/** What a data type needs from the server; the adapters in `adapters.ts` implement it over JMAP. */
export interface Identified {
  id: string;
}

function stored(object: Identified): StoredObject {
  return object as StoredObject;
}

export interface CollectionBackend<T extends Identified> {
  pull(sinceState: string | null, known: readonly T[]): Promise<PullResult<T>>;
  push(batch: PushBatch<T>): Promise<PushResult<T>>;
}

export interface ReplicaOptions {
  now?: () => number;
  newId?: () => string;
  maxAttempts?: number;
}

export interface CollectionFlushResult {
  sent: number;
  dropped: number;
  offline: boolean;
}

export interface CollectionRejection {
  objectId: string;
  reason: string;
}

interface OperationPayload {
  kind: 'create' | 'update' | 'destroy';
  /** The object removed by a destroy, so the server can be told who lost the event. */
  removed?: StoredObject;
}

/**
 * Offline copy of one data type with incremental pull and a queue of local changes. The conflict
 * rule is the one of the mail replica: the server copy wins, and changes the server has not
 * acknowledged are laid on top of it again; a change to an object gone from the server is dropped.
 */
export class CollectionReplica<T extends Identified> {
  private readonly now: () => number;
  private readonly newId: () => string;
  private readonly maxAttempts: number;
  private sequence = 0;
  private rejections: CollectionRejection[] = [];

  constructor(
    readonly type: DataType,
    private readonly backend: CollectionBackend<T>,
    private readonly store: Store,
    options: ReplicaOptions = {},
  ) {
    this.now = options.now ?? (() => Date.now());
    this.newId = options.newId ?? (() => `local-${String(this.now())}-${String((this.sequence += 1))}`);
    this.maxAttempts = options.maxAttempts ?? 5;
  }

  async list(): Promise<T[]> {
    return (await this.store.all(this.type)) as unknown as T[];
  }

  async get(id: string): Promise<T | undefined> {
    return (await this.store.get(this.type, id)) as unknown as T | undefined;
  }

  async state(): Promise<string | null> {
    return this.store.state(this.type);
  }

  private async queue(): Promise<PendingOperation[]> {
    return (await this.store.pending()).filter((operation) => operation.type === this.type);
  }

  private static kind(operation: PendingOperation): OperationPayload['kind'] {
    return (operation.payload as OperationPayload | undefined)?.kind ?? 'update';
  }

  async pendingCount(): Promise<number> {
    return new Set((await this.queue()).map((operation) => operation.objectId)).size;
  }

  /** Stores server objects with the unacknowledged local changes laid on top; removed ones stay out. */
  private async putWithLocalChanges(
    objects: readonly T[],
    queue: readonly PendingOperation[],
  ): Promise<void> {
    const visible: StoredObject[] = [];
    for (const original of objects) {
      const object = stored(original);
      const own = queue.filter((operation) => operation.objectId === object.id);
      if (own.some((operation) => CollectionReplica.kind(operation) === 'destroy')) continue;
      const patch = own
        .filter((operation) => CollectionReplica.kind(operation) === 'update' && operation.patch)
        .reduce<Record<string, unknown>>(
          (merged, operation) => mergePatches(merged, operation.patch ?? {}),
          {},
        );
      visible.push(Object.keys(patch).length > 0 ? applyPatch(object, patch) : object);
    }
    await this.store.put(this.type, visible);
  }

  /** Brings the copy up to date: changes since the stored state, or everything when the server cannot say. */
  async sync(): Promise<void> {
    let state = await this.store.state(this.type);
    for (;;) {
      const queue = await this.queue();
      let page: PullResult<T>;
      try {
        page = await this.backend.pull(state, await this.list());
      } catch (error) {
        if (!(error instanceof JmapMethodError && error.requiresResync) || state === null) throw error;
        state = null;
        continue;
      }
      if (page.replaceAll) {
        const keep = new Set(
          queue
            .filter((operation) => CollectionReplica.kind(operation) === 'create')
            .map((operation) => operation.objectId),
        );
        const stale = (await this.list()).filter((object) => !keep.has(object.id)).map((object) => object.id);
        await this.store.remove(this.type, stale);
      } else await this.store.remove(this.type, page.removed);
      await this.putWithLocalChanges(page.upserts, queue);
      state = page.state;
      await this.store.setState(this.type, state);
      if (!page.hasMore) return;
    }
  }

  /** Adds an object at once and queues its creation; the id is the one given, or a local one the server replaces. */
  async create(value: Omit<T, 'id'>, id: string = this.newId()): Promise<T> {
    const object = { ...value, id } as unknown as T;
    await this.store.put(this.type, [stored(object)]);
    await this.enqueue(id, 'create', null);
    return object;
  }

  async update(id: string, patch: Record<string, unknown>): Promise<void> {
    const current = await this.get(id);
    if (!current) return;
    await this.store.put(this.type, [applyPatch(stored(current), patch)]);
    const queue = await this.queue();
    if (
      queue.some((operation) => operation.objectId === id && CollectionReplica.kind(operation) === 'create')
    )
      return;
    await this.enqueue(id, 'update', patch);
  }

  async remove(id: string): Promise<void> {
    const current = await this.get(id);
    await this.store.remove(this.type, [id]);
    const own = (await this.queue()).filter((operation) => operation.objectId === id);
    for (const operation of own) await this.store.complete(operation.id);
    if (own.some((operation) => CollectionReplica.kind(operation) === 'create')) return;
    await this.enqueue(id, 'destroy', null, current ? stored(current) : undefined);
  }

  private async enqueue(
    objectId: string,
    kind: OperationPayload['kind'],
    patch: Record<string, unknown> | null,
    removed?: StoredObject,
  ): Promise<void> {
    await this.store.enqueue({
      id: this.newId(),
      type: this.type,
      objectId,
      patch,
      destroy: kind === 'destroy',
      createdAt: this.now(),
      attempts: 0,
      payload: { kind, ...(removed ? { removed } : {}) } satisfies OperationPayload,
    });
  }

  /** Sends the queue. Offline, it stays; a change the server keeps refusing is dropped and the server's copy returns. */
  async flush(): Promise<CollectionFlushResult> {
    const operations = await this.queue();
    if (operations.length === 0) return { sent: 0, dropped: 0, offline: false };
    const byObject = new Map<string, PendingOperation[]>();
    for (const operation of operations)
      byObject.set(operation.objectId, [...(byObject.get(operation.objectId) ?? []), operation]);
    const batch: PushBatch<T> = { create: [], update: [], destroy: [] };
    for (const [id, list] of [...byObject]) {
      const current = await this.get(id);
      const kinds = list.map((operation) => CollectionReplica.kind(operation));
      if (kinds.includes('destroy')) {
        const removed = list
          .map((operation) => (operation.payload as OperationPayload).removed)
          .find(Boolean);
        batch.destroy.push({ id, current: removed as T | undefined });
      } else if (!current) {
        for (const operation of list) await this.store.complete(operation.id);
        byObject.delete(id);
      } else if (kinds.includes('create')) {
        const value = Object.fromEntries(Object.entries(current).filter(([key]) => key !== 'id'));
        batch.create.push({ id, value: value as Omit<T, 'id'> });
      } else {
        const patch = list.reduce<Record<string, unknown>>(
          (merged, operation) => mergePatches(merged, operation.patch ?? {}),
          {},
        );
        batch.update.push({ id, patch, current });
      }
    }
    if (byObject.size === 0) return { sent: 0, dropped: 0, offline: false };
    let result: PushResult<T>;
    try {
      result = await this.backend.push(batch);
    } catch (error) {
      if (error instanceof JmapNetworkError) return { sent: 0, dropped: 0, offline: true };
      if (!(error instanceof JmapMethodError)) throw error;
      const failures = Object.fromEntries(
        [...batch.create, ...batch.update, ...batch.destroy].map((entry) => [entry.id, error.type]),
      );
      result = { created: {}, failures };
    }
    return this.settle(byObject, result);
  }

  private async settle(
    byObject: Map<string, PendingOperation[]>,
    result: PushResult<T>,
  ): Promise<CollectionFlushResult> {
    let sent = 0;
    let dropped = 0;
    for (const [id, list] of byObject) {
      const failure = result.failures[id];
      if (!failure) {
        for (const operation of list) await this.store.complete(operation.id);
        const created = result.created[id];
        if (created) {
          if (created.id !== id) await this.store.remove(this.type, [id]);
          await this.store.put(this.type, [stored(created)]);
        }
        sent += 1;
        continue;
      }
      const exhausted =
        failure === 'notFound' || list.some((operation) => operation.attempts + 1 >= this.maxAttempts);
      for (const operation of list) {
        if (exhausted) await this.store.complete(operation.id);
        else await this.store.retry(operation.id);
      }
      if (!exhausted) continue;
      dropped += 1;
      this.rejections.push({ objectId: id, reason: failure });
      if (failure === 'notFound') await this.store.remove(this.type, [id]);
    }
    if (dropped > 0) {
      await this.store.setState(this.type, null);
      await this.sync();
    }
    return { sent, dropped, offline: false };
  }

  takeRejections(): CollectionRejection[] {
    const taken = this.rejections;
    this.rejections = [];
    return taken;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
