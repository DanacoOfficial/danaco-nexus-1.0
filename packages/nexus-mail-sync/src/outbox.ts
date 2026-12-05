// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/outbox.ts
// Responsibility:   Implements outbox.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import type { PendingOperation, Store } from './store.js';

export type OutboxKind = 'send' | 'draft';

export interface OutboxEntry<Payload> {
  /** One entry per composer window: saving again replaces it, sending turns a draft into a send. */
  id: string;
  kind: OutboxKind;
  payload: Payload;
  createdAt: number;
  attempts: number;
  /** Why the last delivery failed; such an entry waits for the person to retry or discard it. */
  failure: string | null;
}

interface Stored<Payload> {
  kind: OutboxKind;
  payload: Payload;
  failure: string | null;
}

export interface OutboxResult {
  delivered: string[];
  failed: { id: string; reason: string }[];
  offline: boolean;
}

/**
 * Messages written without a connection. A message to send, or a draft to save, is kept in the
 * replica and delivered in order once the server answers; one the server refuses stays listed with
 * the reason, so nothing the person wrote is lost silently.
 */
export class Outbox<Payload> {
  constructor(
    private readonly store: Store,
    private readonly now: () => number = () => Date.now(),
  ) {}

  private static entry<Payload>(operation: PendingOperation): OutboxEntry<Payload> {
    const stored = operation.payload as Stored<Payload>;
    return {
      id: operation.objectId,
      kind: stored.kind,
      payload: stored.payload,
      createdAt: operation.createdAt,
      attempts: operation.attempts,
      failure: stored.failure,
    };
  }

  private operation(
    id: string,
    stored: Stored<Payload>,
    createdAt: number,
    attempts: number,
  ): PendingOperation {
    return {
      id: `outbox-${id}`,
      type: 'Outbox',
      objectId: id,
      patch: null,
      destroy: false,
      createdAt,
      attempts,
      payload: stored,
    };
  }

  async put(id: string, kind: OutboxKind, payload: Payload): Promise<void> {
    const previous = (await this.store.pending()).find((operation) => operation.id === `outbox-${id}`);
    await this.store.enqueue(
      this.operation(id, { kind, payload, failure: null }, previous?.createdAt ?? this.now(), 0),
    );
  }

  async remove(id: string): Promise<void> {
    await this.store.complete(`outbox-${id}`);
  }

  async list(): Promise<OutboxEntry<Payload>[]> {
    return (await this.store.pending())
      .filter((operation) => operation.type === 'Outbox')
      .map((operation) => Outbox.entry<Payload>(operation));
  }

  /** Lets a failed entry be delivered again by the next `flush`. */
  async retry(id: string): Promise<void> {
    const found = (await this.list()).find((entry) => entry.id === id);
    if (found) await this.store.enqueue(this.operation(id, { ...found, failure: null }, found.createdAt, 0));
  }

  /**
   * Delivers the waiting messages in order. `deliver` gets a second argument, `remember`, that writes a change of the
   * payload back to the entry at once: a delivery that gets halfway (the draft is on the server, the sending failed)
   * notes what it already did, so the next attempt continues instead of making a second copy.
   */
  async flush(
    deliver: (entry: OutboxEntry<Payload>, remember: (change: Partial<Payload>) => Promise<void>) => Promise<void>,
  ): Promise<OutboxResult> {
    const result: OutboxResult = { delivered: [], failed: [], offline: false };
    for (const listed of await this.list()) {
      let entry = listed;
      if (entry.failure !== null) continue;
      const remember = async (change: Partial<Payload>): Promise<void> => {
        entry = { ...entry, payload: { ...entry.payload, ...change } };
        await this.store.enqueue(
          this.operation(
            entry.id,
            { kind: entry.kind, payload: entry.payload, failure: null },
            entry.createdAt,
            entry.attempts,
          ),
        );
      };
      try {
        await deliver(entry, remember);
        await this.remove(entry.id);
        result.delivered.push(entry.id);
      } catch (error) {
        if (error instanceof JmapNetworkError) {
          result.offline = true;
          return result;
        }
        const reason = error instanceof Error ? error.message : String(error);
        await this.store.enqueue(
          this.operation(
            entry.id,
            { kind: entry.kind, payload: entry.payload, failure: reason },
            entry.createdAt,
            entry.attempts + 1,
          ),
        );
        result.failed.push({ id: entry.id, reason });
      }
    }
    return result;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
