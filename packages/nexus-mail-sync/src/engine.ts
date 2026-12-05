// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/engine.ts
// Responsibility:   Implements engine.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type ChangesResponse,
  type Email,
  type GetResponse,
  JmapMethodError,
  JmapNetworkError,
  LIST_PROPERTIES,
  type Mailbox,
  type PageRequest,
  type QueryResponse,
  type SetResponse,
  type StateChange,
} from '@nexus-mail/jmap-client';
import { applyPatch, mergePatches } from './patch.js';
import type { PendingOperation, Store, StoredObject } from './store.js';

/** The mail operations the engine needs; `MailApi` implements them, tests pass a double. */
export interface MailBackend {
  readonly accountId: string;
  mailboxes(): Promise<GetResponse<Mailbox>>;
  mailboxChanges(sinceState: string): Promise<ChangesResponse>;
  emails(ids: readonly string[], properties?: readonly string[]): Promise<GetResponse<Email>>;
  emailChanges(sinceState: string, maxChanges?: number): Promise<ChangesResponse>;
  page(request: PageRequest): Promise<{ query: QueryResponse; emails: GetResponse<Email> }>;
  updateEmails(update: Record<string, Record<string, unknown>>): Promise<SetResponse<Email>>;
  destroyEmails(ids: readonly string[]): Promise<SetResponse<Email>>;
}

export interface SyncOptions {
  now?: () => number;
  newId?: () => string;
  /** Attempts after which a rejected change is dropped and the object reloaded from the server. */
  maxAttempts?: number;
}

export interface FlushResult {
  sent: number;
  dropped: number;
  offline: boolean;
}

/** A change the server refused for good, with the server's reason (`notFound`, `forbidden`, `overQuota`…). */
export interface Rejection {
  objectId: string;
  reason: string;
}

/** Most message bodies kept for offline reading; the ones opened longest ago go first. */
export const MAX_CACHED_BODIES = 300;

/**
 * Keeps the local store in step with the server using JMAP state strings, and replays offline
 * changes. Conflict rule, the same on every device: the server copy wins, unacknowledged local
 * changes are re-applied on top of it in order, and a change to a deleted object is discarded.
 */
export class SyncEngine {
  private readonly now: () => number;
  private readonly newId: () => string;
  private readonly maxAttempts: number;
  private sequence = 0;
  private rejections: Rejection[] = [];

  constructor(
    private readonly api: MailBackend,
    private readonly store: Store,
    options: SyncOptions = {},
  ) {
    this.now = options.now ?? (() => Date.now());
    this.newId = options.newId ?? (() => `op-${this.now()}-${(this.sequence += 1)}`);
    this.maxAttempts = options.maxAttempts ?? 5;
  }

  /** Pending local patches for an object, merged in order. */
  private async localPatch(
    objectId: string,
  ): Promise<{ patch: Record<string, unknown>; destroyed: boolean }> {
    let patch: Record<string, unknown> = {};
    let destroyed = false;
    for (const operation of await this.store.pending()) {
      if (operation.type !== 'Email' || operation.objectId !== objectId) continue;
      if (operation.destroy) destroyed = true;
      else if (operation.patch) patch = mergePatches(patch, operation.patch);
    }
    return { patch, destroyed };
  }

  /** Stores server objects with the pending local changes applied on top. */
  private async putWithLocalChanges(
    type: 'Email' | 'Mailbox',
    objects: readonly StoredObject[],
  ): Promise<void> {
    const visible: StoredObject[] = [];
    for (const object of objects) {
      const local = await this.localPatch(object.id);
      if (local.destroyed) continue;
      visible.push(Object.keys(local.patch).length > 0 ? applyPatch(object, local.patch) : object);
    }
    await this.store.put(type, visible);
  }

  async syncMailboxes(): Promise<void> {
    let state = await this.store.state('Mailbox');
    if (state !== null) {
      try {
        for (;;) {
          const changes = await this.api.mailboxChanges(state);
          await this.store.remove('Mailbox', changes.destroyed);
          const ids = [...changes.created, ...changes.updated];
          if (ids.length > 0) {
            const all = await this.api.mailboxes();
            await this.store.put(
              'Mailbox',
              all.list.filter((mailbox) => ids.includes(mailbox.id)) as unknown as StoredObject[],
            );
          }
          state = changes.newState;
          await this.store.setState('Mailbox', state);
          if (!changes.hasMoreChanges) return;
        }
      } catch (error) {
        if (!(error instanceof JmapMethodError && error.requiresResync)) throw error;
      }
    }
    const all = await this.api.mailboxes();
    await this.store.clear('Mailbox');
    await this.store.put('Mailbox', all.list as unknown as StoredObject[]);
    await this.store.setState('Mailbox', all.state);
  }

  /** Loads one page of a message list (the visible window); the state marks what later changes build on. */
  async loadPage(request: PageRequest): Promise<QueryResponse> {
    return (await this.loadPageWithEmails(request)).query;
  }

  /** Like `loadPage`, and returns the messages as stored: pending local changes already applied. */
  async loadPageWithEmails(request: PageRequest): Promise<{ query: QueryResponse; emails: Email[] }> {
    const page = await this.api.page(request);
    await this.putWithLocalChanges('Email', page.emails.list as unknown as StoredObject[]);
    if ((await this.store.state('Email')) === null) await this.store.setState('Email', page.emails.state);
    const stored = await Promise.all(page.emails.list.map((email) => this.store.get('Email', email.id)));
    return {
      query: page.query,
      emails: stored.filter((email) => email !== undefined) as unknown as Email[],
    };
  }

  async syncEmails(): Promise<void> {
    let state = await this.store.state('Email');
    if (state === null) {
      const initial = await this.api.emails([], LIST_PROPERTIES);
      await this.store.setState('Email', initial.state);
      return;
    }
    try {
      for (;;) {
        const changes = await this.api.emailChanges(state);
        await this.store.remove('Email', changes.destroyed);
        await this.store.remove('EmailBody', changes.destroyed);
        const ids = [...changes.created, ...changes.updated];
        if (ids.length > 0) {
          const fetched = await this.api.emails(ids, LIST_PROPERTIES);
          await this.putWithLocalChanges('Email', fetched.list as unknown as StoredObject[]);
        }
        state = changes.newState;
        await this.store.setState('Email', state);
        if (!changes.hasMoreChanges) return;
      }
    } catch (error) {
      if (!(error instanceof JmapMethodError && error.requiresResync)) throw error;
      // The server can no longer describe changes since our state: rebuild from a fresh state.
      await this.store.clear('Email');
      const fresh = await this.api.emails([], LIST_PROPERTIES);
      await this.store.setState('Email', fresh.state);
    }
  }

  /** Reacts to a push notification: only data types whose state moved are synchronised. */
  async onStateChange(change: StateChange): Promise<void> {
    const states = change.changed[this.api.accountId];
    if (!states) return;
    if (states['Mailbox'] && states['Mailbox'] !== (await this.store.state('Mailbox')))
      await this.syncMailboxes();
    if (states['Email'] && states['Email'] !== (await this.store.state('Email'))) await this.syncEmails();
  }

  /** Records a change locally at once (optimistic UI) and queues it for the server. */
  async updateEmail(id: string, patch: Record<string, unknown>): Promise<void> {
    const current = await this.store.get('Email', id);
    if (current) await this.store.put('Email', [applyPatch(current, patch)]);
    await this.store.enqueue(this.operation(id, patch, false));
  }

  async destroyEmail(id: string): Promise<void> {
    await this.store.remove('Email', [id]);
    await this.store.remove('EmailBody', [id]);
    await this.store.enqueue(this.operation(id, null, true));
  }

  private operation(
    objectId: string,
    patch: Record<string, unknown> | null,
    destroy: boolean,
  ): PendingOperation {
    return { id: this.newId(), type: 'Email', objectId, patch, destroy, createdAt: this.now(), attempts: 0 };
  }

  /**
   * Sends queued changes; consecutive changes of one object travel as one merged patch. Offline, the
   * queue stays as it is. A change the server rejects is retried later and, after `maxAttempts`,
   * discarded with the object reloaded so the screen shows the server's truth again.
   */
  async flush(): Promise<FlushResult> {
    const operations = (await this.store.pending()).filter((operation) => operation.type === 'Email');
    if (operations.length === 0) return { sent: 0, dropped: 0, offline: false };
    const byObject = new Map<string, PendingOperation[]>();
    for (const operation of operations)
      byObject.set(operation.objectId, [...(byObject.get(operation.objectId) ?? []), operation]);
    const update: Record<string, Record<string, unknown>> = {};
    const destroy: string[] = [];
    for (const [objectId, list] of byObject) {
      if (list.some((operation) => operation.destroy)) destroy.push(objectId);
      else
        update[objectId] = list.reduce<Record<string, unknown>>(
          (patch, operation) => mergePatches(patch, operation.patch ?? {}),
          {},
        );
    }
    const failures: Record<string, { type: string }> = {};
    // A method error rejects every object of that call; counting it as their failure lets the
    // attempt limit drop them, instead of one bad change blocking the queue forever.
    const call = async (ids: string[], send: () => Promise<SetResponse<Email>>) => {
      try {
        const response = await send();
        Object.assign(failures, response.notUpdated ?? {}, response.notDestroyed ?? {});
      } catch (error) {
        if (!(error instanceof JmapMethodError)) throw error;
        for (const id of ids) failures[id] = { type: error.type };
      }
    };
    try {
      if (Object.keys(update).length > 0)
        await call(Object.keys(update), () => this.api.updateEmails(update));
      if (destroy.length > 0) await call(destroy, () => this.api.destroyEmails(destroy));
    } catch (error) {
      if (error instanceof JmapNetworkError) return { sent: 0, dropped: 0, offline: true };
      throw error;
    }
    let sent = 0;
    let dropped = 0;
    const reload: string[] = [];
    for (const [objectId, list] of byObject) {
      const failure = failures[objectId];
      if (!failure) {
        for (const operation of list) await this.store.complete(operation.id);
        sent += 1;
        continue;
      }
      const exhausted =
        failure.type === 'notFound' || list.some((operation) => operation.attempts + 1 >= this.maxAttempts);
      for (const operation of list) {
        if (exhausted) await this.store.complete(operation.id);
        else await this.store.retry(operation.id);
      }
      if (!exhausted) continue;
      dropped += 1;
      this.rejections.push({ objectId, reason: failure.type });
      if (failure.type === 'notFound') await this.store.remove('Email', [objectId]);
      else reload.push(objectId);
    }
    if (reload.length > 0) {
      const fresh = await this.api.emails(reload, LIST_PROPERTIES);
      await this.store.put('Email', fresh.list as unknown as StoredObject[]);
    }
    return { sent, dropped, offline: false };
  }

  /** Changes the server refused since the last call, oldest first; the list is cleared. */
  takeRejections(): Rejection[] {
    const taken = this.rejections;
    this.rejections = [];
    return taken;
  }

  /** The message list entries the replica holds: loaded pages and everything that changed since. */
  async localEmails(): Promise<Email[]> {
    return (await this.store.all('Email')) as unknown as Email[];
  }

  async localMailboxes(): Promise<Mailbox[]> {
    return (await this.store.all('Mailbox')) as unknown as Mailbox[];
  }

  /** Keeps a message opened in full so that it can be read offline. */
  async cacheBody(email: Email): Promise<void> {
    await this.store.put('EmailBody', [email as unknown as StoredObject]);
    const order = await this.bodyOrder();
    const next = [...order.filter((id) => id !== email.id), email.id];
    const evicted = next.length > MAX_CACHED_BODIES ? next.splice(0, next.length - MAX_CACHED_BODIES) : [];
    if (evicted.length > 0) await this.store.remove('EmailBody', evicted);
    await this.store.setState('EmailBody', JSON.stringify(next));
  }

  async cachedBody(id: string): Promise<Email | undefined> {
    return (await this.store.get('EmailBody', id)) as unknown as Email | undefined;
  }

  private async bodyOrder(): Promise<string[]> {
    const stored = await this.store.state('EmailBody');
    if (stored === null) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
