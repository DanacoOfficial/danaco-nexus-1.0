// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/offline.test.ts
// Responsibility:   Implements offline.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Email, JmapNetworkError, type SetResponse } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { MAX_CACHED_BODIES, type MailBackend, SyncEngine } from './engine.js';
import { Outbox } from './outbox.js';
import { readReplica } from './replica.js';
import { MemoryStore } from './store.js';

function email(id: string, mailbox: string, at: string, extra: Partial<Email> = {}): Email {
  return {
    id,
    threadId: `t-${id}`,
    mailboxIds: { [mailbox]: true },
    keywords: {},
    receivedAt: at,
    subject: `Temat ${id}`,
    preview: `podgląd ${id}`,
    from: [{ name: 'Anna', email: 'anna@example.com' }],
    ...extra,
  } as unknown as Email;
}

const all = [
  email('e1', 'inbox', '2026-10-01T10:00:00Z'),
  email('e2', 'inbox', '2026-10-03T10:00:00Z', { threadId: 't-shared' }),
  email('e3', 'inbox', '2026-10-02T10:00:00Z', { threadId: 't-shared', keywords: { $pinned: true } }),
  email('e4', 'sent', '2026-10-04T10:00:00Z', {
    subject: 'Faktura',
    from: [{ name: null, email: 'jan@example.com' }],
  }),
];

describe('reading the replica', () => {
  const query = { mailboxId: 'inbox', collapseThreads: false, position: 0, limit: 10 };

  it('lists a folder newest first with a total', () => {
    const page = readReplica(all, query);
    expect(page.ids).toEqual(['e2', 'e3', 'e1']);
    expect(page.total).toBe(3);
    expect(readReplica(all, { ...query, mailboxId: null }).ids).toEqual(['e4', 'e2', 'e3', 'e1']);
  });

  it('shows one row per conversation, the newest message', () => {
    expect(readReplica(all, { ...query, collapseThreads: true }).ids).toEqual(['e2', 'e1']);
  });

  it('puts pinned messages first and pages the list', () => {
    expect(readReplica(all, { ...query, pinnedKeyword: '$pinned' }).ids).toEqual(['e3', 'e2', 'e1']);
    expect(readReplica(all, { ...query, position: 1, limit: 1 })).toMatchObject({ ids: ['e3'], total: 3 });
  });

  it('searches sender, subject and preview offline', () => {
    expect(readReplica(all, { ...query, mailboxId: null, text: 'faktura' }).ids).toEqual(['e4']);
    expect(readReplica(all, { ...query, mailboxId: null, text: 'ANNA' }).ids).toEqual(['e2', 'e3', 'e1']);
    expect(readReplica(all, { ...query, mailboxId: null, text: 'jan@' }).ids).toEqual(['e4']);
    expect(readReplica(all, { ...query, text: 'nic' }).ids).toEqual([]);
  });
});

class Backend implements MailBackend {
  readonly accountId = 'a1';
  offline = false;

  mailboxes(): never {
    throw new Error('not used');
  }
  mailboxChanges(): never {
    throw new Error('not used');
  }
  emails(): ReturnType<MailBackend['emails']> {
    return Promise.resolve({
      accountId: 'a1',
      state: 's1',
      list: [email('e1', 'inbox', '2026-10-01T10:00:00Z')],
      notFound: [],
    });
  }
  emailChanges(): never {
    throw new Error('not used');
  }
  page(): ReturnType<MailBackend['page']> {
    return Promise.resolve({
      query: {
        accountId: 'a1',
        queryState: 'q',
        canCalculateChanges: false,
        position: 0,
        ids: ['e1', 'e2'],
        total: 2,
      },
      emails: {
        accountId: 'a1',
        state: 's1',
        list: [email('e1', 'inbox', '2026-10-01T10:00:00Z'), email('e2', 'inbox', '2026-10-02T10:00:00Z')],
        notFound: [],
      },
    });
  }
  updateEmails(update: Record<string, Record<string, unknown>>): Promise<SetResponse<Email>> {
    if (this.offline) return Promise.reject(new JmapNetworkError(new TypeError('fetch failed')));
    const notUpdated = Object.fromEntries(
      Object.keys(update).map((id) => [id, { type: id === 'e1' ? 'forbidden' : 'notFound' }]),
    );
    return Promise.resolve({ notUpdated } as unknown as SetResponse<Email>);
  }
  destroyEmails(): never {
    throw new Error('not used');
  }
}

describe('what the engine keeps for offline use', () => {
  it('returns the messages as stored, with local changes applied', async () => {
    const store = new MemoryStore();
    const engine = new SyncEngine(new Backend(), store);
    await engine.loadPage({ limit: 10 });
    await engine.updateEmail('e1', { 'keywords/$seen': true });
    const page = await engine.loadPageWithEmails({ limit: 10 });
    expect(page.query.ids).toEqual(['e1', 'e2']);
    expect(page.emails.find((entry) => entry.id === 'e1')?.keywords).toEqual({ $seen: true });
    expect((await engine.localEmails()).map((entry) => entry.id).sort()).toEqual(['e1', 'e2']);
    expect(await engine.localMailboxes()).toEqual([]);
  });

  it('keeps opened messages and drops the oldest beyond the limit', async () => {
    const engine = new SyncEngine(new Backend(), new MemoryStore());
    for (let index = 0; index <= MAX_CACHED_BODIES; index += 1)
      await engine.cacheBody(email(`b${String(index)}`, 'inbox', '2026-10-01T10:00:00Z'));
    expect(await engine.cachedBody('b0')).toBeUndefined();
    expect((await engine.cachedBody('b1'))?.id).toBe('b1');
    expect((await engine.cachedBody(`b${String(MAX_CACHED_BODIES)}`))?.id).toBe(
      `b${String(MAX_CACHED_BODIES)}`,
    );
    await engine.cacheBody(email('b1', 'inbox', '2026-10-01T10:00:00Z'));
    await engine.cacheBody(email('extra', 'inbox', '2026-10-01T10:00:00Z'));
    expect(await engine.cachedBody('b1')).toBeDefined();
    expect(await engine.cachedBody('b2')).toBeUndefined();
  });

  it('reports the changes the server refused, once, and ignores the outbox when flushing', async () => {
    const store = new MemoryStore();
    const engine = new SyncEngine(new Backend(), store, { maxAttempts: 1 });
    await new Outbox<string>(store).put('draft-1', 'draft', 'x');
    await engine.loadPage({ limit: 10 });
    await engine.updateEmail('e1', { 'keywords/$seen': true });
    await engine.updateEmail('e2', { 'keywords/$seen': true });
    const result = await engine.flush();
    expect(result.dropped).toBe(2);
    expect(engine.takeRejections()).toEqual([
      { objectId: 'e1', reason: 'forbidden' },
      { objectId: 'e2', reason: 'notFound' },
    ]);
    expect(engine.takeRejections()).toEqual([]);
    expect((await store.pending()).map((operation) => operation.type)).toEqual(['Outbox']);
  });
});

describe('outbox', () => {
  const entry = async (outbox: Outbox<string>) =>
    (await outbox.list()).map((item) => [item.id, item.kind, item.failure]);

  it('keeps one entry per window, turns a draft into a send, and removes entries', async () => {
    const outbox = new Outbox<string>(new MemoryStore(), () => 5);
    await outbox.put('w1', 'draft', 'first');
    await outbox.put('w1', 'draft', 'second');
    await outbox.put('w2', 'draft', 'other');
    await outbox.put('w1', 'send', 'final');
    expect(await entry(outbox)).toEqual([
      ['w1', 'send', null],
      ['w2', 'draft', null],
    ]);
    expect((await outbox.list())[0]?.payload).toBe('final');
    await outbox.remove('w2');
    expect(await entry(outbox)).toEqual([['w1', 'send', null]]);
  });

  it('delivers in order and stops when the connection is gone', async () => {
    const outbox = new Outbox<string>(new MemoryStore());
    await outbox.put('w1', 'send', 'a');
    await outbox.put('w2', 'send', 'b');
    const seen: string[] = [];
    const offline = await outbox.flush((item) => {
      seen.push(item.payload);
      return Promise.reject(new JmapNetworkError(new TypeError('fetch failed')));
    });
    expect(offline).toEqual({ delivered: [], failed: [], offline: true });
    expect(seen).toEqual(['a']);
    const online = await outbox.flush((item) => {
      seen.push(item.payload);
      return Promise.resolve();
    });
    expect(online).toEqual({ delivered: ['w1', 'w2'], failed: [], offline: false });
    expect(await outbox.list()).toEqual([]);
  });

  it('keeps a message the server refused, with the reason, until the person retries it', async () => {
    const outbox = new Outbox<string>(new MemoryStore());
    await outbox.put('w1', 'send', 'a');
    await outbox.put('w2', 'send', 'b');
    const delivered: string[] = [];
    const first = await outbox.flush((item) => {
      if (item.id === 'w1') return Promise.reject(new Error('forbiddenFrom'));
      delivered.push(item.id);
      return Promise.resolve();
    });
    expect(first.failed).toEqual([{ id: 'w1', reason: 'forbiddenFrom' }]);
    expect(first.delivered).toEqual(['w2']);
    const [refused] = await outbox.list();
    expect(refused).toMatchObject({ id: 'w1', failure: 'forbiddenFrom', attempts: 1 });
    expect((await outbox.flush(() => Promise.reject(new Error('again')))).failed).toEqual([]);
    await outbox.retry('w1');
    await outbox.retry('unknown');
    expect((await outbox.list())[0]?.failure).toBeNull();
    expect((await outbox.flush(() => Promise.reject('plain text'))).failed).toEqual([
      { id: 'w1', reason: 'plain text' },
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
