// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/mail-repository.ts
// Responsibility:   Implements mail-repository.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MessageChange } from '../actions.js';
import type { PageSource } from '../pager.js';
import {
  type Email,
  type GetResponse,
  JmapNetworkError,
  type Mailbox,
  type MailApi,
  type PageRequest,
  type QueryResponse,
  type StateChange,
} from '@nexus-mail/jmap-client';
import type { FlushResult, Store, SyncEngine } from '@nexus-mail/sync';
import { freeTextOf, ProtectedIndex, withoutFreeText } from '../crypto/search.js';
import { matchesFilter } from './local-filter.js';

type Api = Pick<MailApi, 'accountId' | 'emails' | 'conversation'>;

/** Messages opened recently, kept whole so they can be read without a connection (SQLite on the phone, the replica on the desktop). */
export interface BodyStore {
  get: (id: string) => Promise<Email | undefined>;
  put: (email: Email) => Promise<void>;
  remove: (ids: readonly string[]) => Promise<void>;
}

/** Bodies kept in the replica of the sync engine, as the desktop app does; the engine limits their number. */
export function engineBodies(engine: Pick<SyncEngine, 'cacheBody' | 'cachedBody'>, store: Store): BodyStore {
  return {
    get: (id) => engine.cachedBody(id),
    put: (email) => engine.cacheBody(email),
    remove: (ids) => store.remove('EmailBody', ids),
  };
}

/**
 * The mailbox as the phone sees it: lists, folders and opened messages come from the server and are kept
 * in the local replica; without a connection the replica answers, and changes wait in the queue of the sync
 * engine until the server can be reached.
 */
export class MailRepository {
  /** False after a request failed for lack of a connection, until the next one succeeds. */
  online = true;

  /** The text of encrypted messages opened on this device, for the search the server cannot do. */
  readonly protectedIndex: ProtectedIndex;

  constructor(
    private readonly api: Api,
    private readonly engine: SyncEngine,
    private readonly store: Store,
    private readonly bodies: BodyStore,
  ) {
    this.protectedIndex = new ProtectedIndex(store);
  }

  private async remember<T>(online: () => Promise<T>, offline: () => Promise<T>): Promise<T> {
    try {
      const result = await online();
      this.online = true;
      return result;
    } catch (error) {
      if (!(error instanceof JmapNetworkError)) throw error;
      this.online = false;
      return offline();
    }
  }

  mailboxes(): Promise<Mailbox[]> {
    return this.remember(
      async () => {
        await this.engine.syncMailboxes();
        return (await this.store.all('Mailbox')) as unknown as Mailbox[];
      },
      async () => (await this.store.all('Mailbox')) as unknown as Mailbox[],
    );
  }

  /** Pages of a message list for a `MessagePager`: from the server when reachable, from the replica otherwise. */
  pageSource(): PageSource {
    return {
      page: async (request) =>
        this.withProtectedHits(
          request,
          await this.remember(
            () => this.serverPage(request),
            () => this.replicaPage(request),
          ),
        ),
    };
  }

  /**
   * A search adds the encrypted messages the person opened on this device whose text matches (ADR-0096): the server
   * cannot read them, so only the local index can find them by what they say.
   */
  private async withProtectedHits(
    request: PageRequest,
    result: { query: QueryResponse; emails: GetResponse<Email> },
  ): Promise<{ query: QueryResponse; emails: GetResponse<Email> }> {
    const text = freeTextOf(request.filter ?? null);
    if (!text || (request.position ?? 0) > 0) return result;
    const known = new Set(result.query.ids);
    const ids = (await this.protectedIndex.match(text)).filter((id) => !known.has(id));
    if (ids.length === 0) return result;
    const rest = request.filter ? withoutFreeText(request.filter) : null;
    const found = (await Promise.all(ids.map((id) => this.store.get('Email', id))))
      .flatMap((entry) => (entry ? [entry as unknown as Email] : []))
      .filter((email) => matchesFilter(email, rest));
    if (found.length === 0) return result;
    const list = [...result.emails.list, ...found].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    return {
      query: {
        ...result.query,
        ids: list.map((email) => email.id),
        total: (result.query.total ?? result.query.ids.length) + found.length,
      },
      emails: { ...result.emails, list },
    };
  }

  private async serverPage(
    request: PageRequest,
  ): Promise<{ query: QueryResponse; emails: GetResponse<Email> }> {
    const query = await this.engine.loadPage(request);
    // The replica holds each message with the changes still waiting in the queue applied.
    const stored = await Promise.all(query.ids.map((id) => this.store.get('Email', id)));
    const list = stored.flatMap((entry) => (entry ? [entry as unknown as Email] : []));
    return { query, emails: { accountId: this.api.accountId, state: '', list, notFound: [] } };
  }

  private async replicaPage(
    request: PageRequest,
  ): Promise<{ query: QueryResponse; emails: GetResponse<Email> }> {
    const all = ((await this.store.all('Email')) as unknown as Email[])
      .filter((email) => matchesFilter(email, request.filter ?? null))
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    const seen = new Set<string>();
    const rows = request.collapseThreads
      ? all.filter((email) => (seen.has(email.threadId) ? false : (seen.add(email.threadId), true)))
      : all;
    const position = request.position ?? 0;
    const list = rows.slice(position, position + request.limit);
    return {
      query: {
        accountId: this.api.accountId,
        queryState: '',
        canCalculateChanges: false,
        position,
        ids: list.map((email) => email.id),
        total: rows.length,
      },
      emails: { accountId: this.api.accountId, state: '', list, notFound: [] },
    };
  }

  /** An opened message with its body; throws the network error when it was never opened on this phone. */
  async message(id: string): Promise<Email | undefined> {
    return this.remember(
      async () => {
        const email = (await this.api.emails([id])).list[0];
        if (email) await this.bodies.put(email);
        return email;
      },
      async () => {
        const cached = await this.bodies.get(id);
        if (!cached) throw new JmapNetworkError(new Error('message not available offline'));
        return cached;
      },
    );
  }

  /** The conversation of a message, oldest first; offline only the messages opened before. */
  conversation(threadId: string): Promise<Email[]> {
    return this.remember(
      async () => {
        const emails = await this.api.conversation(threadId);
        for (const email of emails) await this.bodies.put(email);
        return emails;
      },
      async () => {
        const known = ((await this.store.all('Email')) as unknown as Email[]).filter(
          (email) => email.threadId === threadId,
        );
        const opened = await Promise.all(known.map((email) => this.bodies.get(email.id)));
        const list = opened.flatMap((email) => (email ? [email] : []));
        if (list.length === 0) throw new JmapNetworkError(new Error('conversation not available offline'));
        return list.sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
      },
    );
  }

  /** Applies a change at once in the replica and sends it when the server can be reached. */
  async change(change: MessageChange): Promise<FlushResult> {
    for (const [id, patch] of Object.entries(change.update)) await this.engine.updateEmail(id, patch);
    for (const id of change.destroy) {
      await this.engine.destroyEmail(id);
      await this.bodies.remove([id]);
      await this.protectedIndex.remove([id]);
    }
    return this.flush();
  }

  async flush(): Promise<FlushResult> {
    const result = await this.engine.flush();
    this.online = !result.offline;
    return result;
  }

  /** Brings the replica up to date: folders, changed messages and the queue. */
  async sync(): Promise<void> {
    await this.remember(
      async () => {
        await this.engine.syncMailboxes();
        await this.engine.syncEmails();
        await this.engine.flush();
      },
      () => Promise.resolve(),
    );
  }

  /** A push notification of the server (data changed): synchronises the types that moved. */
  async onPush(change: StateChange): Promise<void> {
    await this.remember(
      () => this.engine.onStateChange(change),
      () => Promise.resolve(),
    );
  }

  async pendingChanges(): Promise<number> {
    return (await this.store.pending()).length;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
