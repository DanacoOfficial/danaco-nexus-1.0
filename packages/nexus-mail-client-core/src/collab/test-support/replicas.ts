// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/test-support/replicas.ts
// Responsibility:   Implements replicas.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import {
  type CollectionBackend,
  CollectionReplica,
  type Identified,
  MemoryStore,
  type PullResult,
  type PushBatch,
  type PushResult,
} from '@nexus-mail/sync';

/** A server of one kind of object that lives in memory, for tests of the controllers. */
export class MemoryBackend<T extends Identified> implements CollectionBackend<T> {
  objects = new Map<string, T>();
  online = true;
  pushes: PushBatch<T>[] = [];
  pulls = 0;
  failure: Error | null = null;
  private counter = 0;

  constructor(initial: readonly T[] = []) {
    for (const object of initial) this.objects.set(object.id, object);
  }

  pull(): Promise<PullResult<T>> {
    this.pulls += 1;
    if (!this.online) return Promise.reject(new JmapNetworkError(new Error('offline')));
    if (this.failure) return Promise.reject(this.failure);
    return Promise.resolve({
      state: `s${String(this.pulls)}`,
      upserts: [...this.objects.values()],
      removed: [],
      replaceAll: true,
      hasMore: false,
    });
  }

  push(batch: PushBatch<T>): Promise<PushResult<T>> {
    if (!this.online) return Promise.reject(new JmapNetworkError(new Error('offline')));
    this.pushes.push(batch);
    const created: Record<string, T> = {};
    for (const entry of batch.create) {
      const id = entry.id.startsWith('local-') ? `srv-${String((this.counter += 1))}` : entry.id;
      const object = { ...entry.value, id } as unknown as T;
      this.objects.set(object.id, object);
      created[entry.id] = object;
    }
    for (const entry of batch.update) this.objects.set(entry.id, entry.current);
    for (const entry of batch.destroy) this.objects.delete(entry.id);
    return Promise.resolve({ created, failures: {} });
  }
}

export function replicaOf<T extends Identified>(
  type: ConstructorParameters<typeof CollectionReplica>[0],
  backend: CollectionBackend<T>,
  store = new MemoryStore(),
): CollectionReplica<T> {
  let counter = 0;
  return new CollectionReplica<T>(type, backend, store, {
    now: () => 1_000,
    newId: () => `local-${String((counter += 1))}`,
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
