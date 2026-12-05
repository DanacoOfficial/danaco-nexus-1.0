// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/engine.test.ts
// Responsibility:   Implements engine.test.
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
  type Mailbox,
  type SetResponse,
} from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { type MailBackend, SyncEngine } from './engine.js';
import { applyPatch, mergePatches } from './patch.js';
import { MemoryStore } from './store.js';

/** In-memory JMAP server with a change log, enough to exercise state-based synchronisation. */
class FakeServer implements MailBackend {
  readonly accountId = 'a1';
  emailsById = new Map<string, Record<string, unknown>>();
  mailboxesById = new Map<string, Record<string, unknown>>();
  log: { type: 'Email' | 'Mailbox'; kind: 'created' | 'updated' | 'destroyed'; id: string }[] = [];
  offline = false;
  forgetBefore = 0;
  reject: Record<string, string> = {};
  updates: Record<string, Record<string, unknown>>[] = [];

  state(): string {
    return `s${this.log.length}`;
  }

  record(type: 'Email' | 'Mailbox', kind: 'created' | 'updated' | 'destroyed', id: string): void {
    this.log.push({ type, kind, id });
  }

  addEmail(id: string, keywords: Record<string, true> = {}): void {
    this.emailsById.set(id, { id, subject: id, keywords, mailboxIds: { inbox: true } });
    this.record('Email', 'created', id);
  }

  private changes(type: 'Email' | 'Mailbox', sinceState: string, max = 500): ChangesResponse {
    const since = Number(sinceState.slice(1));
    if (since < this.forgetBefore) throw new JmapMethodError(`${type}/changes`, 'cannotCalculateChanges');
    const entries = this.log.slice(since).filter((entry) => entry.type === type);
    const window = this.log.slice(since, since + max);
    const relevant = window.filter((entry) => entry.type === type);
    const ids = (kind: string) => [
      ...new Set(relevant.filter((entry) => entry.kind === kind).map((entry) => entry.id)),
    ];
    const newState = `s${since + window.length}`;
    return {
      accountId: 'a1',
      oldState: sinceState,
      newState,
      hasMoreChanges: since + window.length < this.log.length && entries.length > relevant.length,
      created: ids('created'),
      updated: ids('updated').filter((id) => !ids('created').includes(id)),
      destroyed: ids('destroyed'),
    };
  }

  mailboxes(): Promise<GetResponse<Mailbox>> {
    return Promise.resolve({
      accountId: 'a1',
      state: this.state(),
      list: [...this.mailboxesById.values()] as unknown as Mailbox[],
      notFound: [],
    });
  }

  mailboxChanges(sinceState: string): Promise<ChangesResponse> {
    return Promise.resolve(this.changes('Mailbox', sinceState));
  }

  emails(ids: readonly string[]): Promise<GetResponse<Email>> {
    const list = ids
      .filter((id) => this.emailsById.has(id))
      .map((id) => structuredClone(this.emailsById.get(id)!));
    return Promise.resolve({
      accountId: 'a1',
      state: this.state(),
      list: list as unknown as Email[],
      notFound: [],
    });
  }

  emailChanges(sinceState: string, maxChanges?: number): Promise<ChangesResponse> {
    try {
      return Promise.resolve(this.changes('Email', sinceState, maxChanges));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  page(): ReturnType<MailBackend['page']> {
    const ids = [...this.emailsById.keys()];
    return this.emails(ids).then((emails) => ({
      query: {
        accountId: 'a1',
        queryState: 'q',
        canCalculateChanges: false,
        position: 0,
        ids,
        total: ids.length,
      },
      emails,
    }));
  }

  updateEmails(update: Record<string, Record<string, unknown>>): Promise<SetResponse<Email>> {
    if (this.offline) return Promise.reject(new JmapNetworkError(new TypeError('fetch failed')));
    this.updates.push(update);
    const notUpdated: Record<string, { type: string }> = {};
    for (const [id, patch] of Object.entries(update)) {
      const email = this.emailsById.get(id);
      if (!email) notUpdated[id] = { type: 'notFound' };
      else if (this.reject[id]) notUpdated[id] = { type: this.reject[id] };
      else {
        this.emailsById.set(id, applyPatch(email as never, patch));
        this.record('Email', 'updated', id);
      }
    }
    return Promise.resolve({
      accountId: 'a1',
      oldState: null,
      newState: this.state(),
      created: null,
      updated: null,
      destroyed: null,
      notCreated: null,
      notUpdated,
      notDestroyed: null,
    });
  }

  destroyEmails(ids: readonly string[]): Promise<SetResponse<Email>> {
    if (this.offline) return Promise.reject(new JmapNetworkError(new TypeError('fetch failed')));
    const notDestroyed: Record<string, { type: string }> = {};
    for (const id of ids) {
      if (!this.emailsById.delete(id)) notDestroyed[id] = { type: 'notFound' };
      else this.record('Email', 'destroyed', id);
    }
    return Promise.resolve({
      accountId: 'a1',
      oldState: null,
      newState: this.state(),
      created: null,
      updated: null,
      destroyed: [...ids],
      notCreated: null,
      notUpdated: null,
      notDestroyed,
    });
  }
}

function setup() {
  const server = new FakeServer();
  const store = new MemoryStore();
  let clock = 1000;
  const engine = new SyncEngine(server, store, { now: () => (clock += 1), maxAttempts: 3 });
  return { server, store, engine };
}

describe('patches', () => {
  it('applies JSON pointer patches including escaped keys and removals', () => {
    const object = { id: 'e1', keywords: { $seen: true }, headers: {} };
    expect(
      applyPatch(object, {
        'keywords/$flagged': true,
        'keywords/$seen': null,
        'headers/a~1b~0c': 'v',
        'new/deep': 1,
      }),
    ).toEqual({
      id: 'e1',
      keywords: { $flagged: true },
      headers: { 'a/b~c': 'v' },
      new: { deep: 1 },
    });
    expect(object.keywords).toEqual({ $seen: true });
  });

  it('merges patches in order and lets a parent replace earlier child keys', () => {
    expect(mergePatches({ 'keywords/$seen': true, subject: 'a' }, { 'keywords/$seen': null })).toEqual({
      subject: 'a',
      'keywords/$seen': null,
    });
    expect(mergePatches({ 'keywords/$seen': true }, { keywords: { $flagged: true } })).toEqual({
      keywords: { $flagged: true },
    });
  });
});

describe('memory store', () => {
  it('returns copies and orders the queue by time then id', async () => {
    const store = new MemoryStore();
    await store.put('Email', [{ id: 'e1', value: { nested: 1 } }]);
    const copy = await store.get('Email', 'e1');
    (copy!['value'] as { nested: number }).nested = 2;
    expect(await store.get('Email', 'e1')).toEqual({ id: 'e1', value: { nested: 1 } });
    expect(await store.get('Email', 'missing')).toBeUndefined();
    const op = (id: string, createdAt: number) => ({
      id,
      type: 'Email' as const,
      objectId: 'e1',
      patch: {},
      destroy: false,
      createdAt,
      attempts: 0,
    });
    await store.enqueue(op('b', 2));
    await store.enqueue(op('a', 2));
    await store.enqueue(op('c', 1));
    expect((await store.pending()).map((entry) => entry.id)).toEqual(['c', 'a', 'b']);
    await store.retry('a');
    await store.retry('missing');
    await store.complete('missing');
    expect((await store.pending()).find((entry) => entry.id === 'a')?.attempts).toBe(1);
    await store.clear('Email');
    expect(await store.all('Email')).toEqual([]);
    expect(await store.state('Email')).toBeNull();
  });
});

describe('sync engine', () => {
  it('loads mailboxes, applies their changes and rebuilds when the server forgot the state', async () => {
    const { server, store, engine } = setup();
    server.mailboxesById.set('inbox', { id: 'inbox', name: 'Inbox' });
    await engine.syncMailboxes();
    expect(await store.all('Mailbox')).toHaveLength(1);
    server.mailboxesById.set('work', { id: 'work', name: 'Work' });
    server.record('Mailbox', 'created', 'work');
    server.mailboxesById.delete('inbox');
    server.record('Mailbox', 'destroyed', 'inbox');
    await engine.syncMailboxes();
    expect((await store.all('Mailbox')).map((mailbox) => mailbox.id)).toEqual(['work']);
    server.record('Mailbox', 'updated', 'work');
    server.forgetBefore = server.log.length;
    await engine.syncMailboxes();
    expect(await store.state('Mailbox')).toBe(server.state());
    // No changes: only the state moves.
    server.record('Email', 'created', 'x');
    await engine.syncMailboxes();
    expect(await store.state('Mailbox')).toBe(server.state());
  });

  it('pages through long change logs and applies created, updated and destroyed emails', async () => {
    const { server, store, engine } = setup();
    server.addEmail('e1');
    await engine.loadPage({ limit: 50 });
    expect(await store.state('Email')).toBe('s1');
    server.addEmail('e2');
    server.emailsById.get('e1')!['subject'] = 'changed';
    server.record('Email', 'updated', 'e1');
    server.emailsById.delete('e2');
    server.record('Email', 'destroyed', 'e2');
    server.addEmail('e3');
    const original = server.emailChanges.bind(server);
    server.emailChanges = (since) => original(since, 2);
    await engine.syncEmails();
    expect((await store.all('Email')).map((email) => [email.id, email['subject']])).toEqual([
      ['e1', 'changed'],
      ['e3', 'e3'],
    ]);
    expect(await store.state('Email')).toBe(server.state());
  });

  it('starts from the current state without downloading the mailbox, and resyncs after a forgotten state', async () => {
    const { server, store, engine } = setup();
    server.addEmail('e1');
    await engine.syncEmails();
    expect(await store.state('Email')).toBe('s1');
    expect(await store.all('Email')).toEqual([]);
    await store.put('Email', [{ id: 'stale' }]);
    server.addEmail('e2');
    server.forgetBefore = server.log.length;
    await engine.syncEmails();
    expect(await store.all('Email')).toEqual([]);
    expect(await store.state('Email')).toBe(server.state());
  });

  it('rethrows unexpected errors of change queries', async () => {
    const { server, store, engine } = setup();
    await store.setState('Email', 's0');
    await store.setState('Mailbox', 's0');
    server.emailChanges = () => Promise.reject(new JmapMethodError('Email/changes', 'serverFail'));
    server.mailboxChanges = () => Promise.reject(new Error('boom'));
    await expect(engine.syncEmails()).rejects.toThrow('serverFail');
    await expect(engine.syncMailboxes()).rejects.toThrow('boom');
  });

  it('applies changes optimistically, sends them merged and keeps them over newer server data until acknowledged', async () => {
    const { server, store, engine } = setup();
    server.addEmail('e1');
    await engine.loadPage({ limit: 50 });
    await engine.updateEmail('e1', { 'keywords/$seen': true });
    await engine.updateEmail('e1', { 'keywords/$flagged': true });
    await engine.updateEmail('unknown-locally', { 'keywords/$seen': true });
    expect((await store.get('Email', 'e1'))!['keywords']).toEqual({ $seen: true, $flagged: true });

    // Another device changed the subject meanwhile; the local keyword changes stay on top.
    server.emailsById.get('e1')!['subject'] = 'from elsewhere';
    server.record('Email', 'updated', 'e1');
    await engine.syncEmails();
    expect(await store.get('Email', 'e1')).toMatchObject({
      subject: 'from elsewhere',
      keywords: { $seen: true, $flagged: true },
    });

    expect(await engine.flush()).toEqual({ sent: 1, dropped: 1, offline: false });
    expect(server.updates[0]).toEqual({
      e1: { 'keywords/$seen': true, 'keywords/$flagged': true },
      'unknown-locally': { 'keywords/$seen': true },
    });
    expect(server.emailsById.get('e1')!['keywords']).toEqual({ $seen: true, $flagged: true });
    expect(await store.pending()).toEqual([]);
    expect(await engine.flush()).toEqual({ sent: 0, dropped: 0, offline: false });
  });

  it('keeps the queue while offline and hides locally deleted messages from later syncs', async () => {
    const { server, store, engine } = setup();
    server.addEmail('e1');
    server.addEmail('e2');
    await engine.loadPage({ limit: 50 });
    await engine.destroyEmail('e2');
    await engine.updateEmail('e1', { 'keywords/$seen': true });
    server.offline = true;
    expect(await engine.flush()).toEqual({ sent: 0, dropped: 0, offline: true });
    await engine.loadPage({ limit: 50 });
    expect((await store.all('Email')).map((email) => email.id)).toEqual(['e1']);
    await engine.updateEmail('e2', { 'keywords/$seen': true });
    server.offline = false;
    expect(await engine.flush()).toMatchObject({ sent: 2, offline: false });
    expect(server.emailsById.has('e2')).toBe(false);
    // Offline during the destroy step only.
    await engine.destroyEmail('e1');
    server.offline = true;
    expect((await engine.flush()).offline).toBe(true);
  });

  it('retries rejected changes and finally reloads the server copy', async () => {
    const { server, store, engine } = setup();
    server.addEmail('e1');
    await engine.loadPage({ limit: 50 });
    server.reject['e1'] = 'forbidden';
    await engine.updateEmail('e1', { 'keywords/$seen': true });
    expect(await engine.flush()).toEqual({ sent: 0, dropped: 0, offline: false });
    expect(await engine.flush()).toEqual({ sent: 0, dropped: 0, offline: false });
    expect(await engine.flush()).toEqual({ sent: 0, dropped: 1, offline: false });
    expect((await store.get('Email', 'e1'))!['keywords']).toEqual({});
    expect(await store.pending()).toEqual([]);
    await engine.destroyEmail('ghost');
    expect(await engine.flush()).toEqual({ sent: 0, dropped: 1, offline: false });
  });

  it('counts a method error as a rejection of its objects, so the queue does not stall', async () => {
    const { server, store, engine } = setup();
    server.addEmail('e1');
    server.addEmail('e2');
    await engine.loadPage({ limit: 50 });
    const update = server.updateEmails.bind(server);
    server.updateEmails = () => Promise.reject(new JmapMethodError('Email/set', 'serverFail'));
    await engine.updateEmail('e1', { 'keywords/$seen': true });
    await engine.destroyEmail('e2');
    expect(await engine.flush()).toEqual({ sent: 1, dropped: 0, offline: false });
    expect(await engine.flush()).toEqual({ sent: 0, dropped: 0, offline: false });
    expect(await engine.flush()).toEqual({ sent: 0, dropped: 1, offline: false });
    expect(await store.pending()).toEqual([]);
    server.updateEmails = update;
  });

  it('rethrows failures that are neither network nor method errors', async () => {
    const { server, engine } = setup();
    server.updateEmails = () => Promise.reject(new Error('boom'));
    await engine.updateEmail('e1', { a: 1 });
    await expect(engine.flush()).rejects.toThrow('boom');
  });

  it('synchronises only the types a push notification reports as changed', async () => {
    const { server, store, engine } = setup();
    server.mailboxesById.set('inbox', { id: 'inbox' });
    await engine.syncMailboxes();
    await engine.syncEmails();
    server.addEmail('e1');
    let mailboxSyncs = 0;
    const original = server.mailboxChanges.bind(server);
    server.mailboxChanges = (since) => {
      mailboxSyncs += 1;
      return original(since);
    };
    await engine.onStateChange({
      '@type': 'StateChange',
      changed: { a1: { Email: server.state(), Mailbox: (await store.state('Mailbox')) ?? '' } },
    });
    expect((await store.all('Email')).map((email) => email.id)).toEqual(['e1']);
    expect(mailboxSyncs).toBe(0);
    await engine.onStateChange({ '@type': 'StateChange', changed: { other: { Email: 'x' } } });
    await engine.onStateChange({ '@type': 'StateChange', changed: { a1: { Mailbox: 'moved' } } });
    expect(mailboxSyncs).toBe(1);
  });

  it('generates operation ids by default', async () => {
    const store = new MemoryStore();
    const engine = new SyncEngine(new FakeServer(), store);
    await engine.updateEmail('e1', { a: 1 });
    await engine.updateEmail('e1', { b: 1 });
    const ids = (await store.pending()).map((operation) => operation.id);
    expect(new Set(ids).size).toBe(2);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
