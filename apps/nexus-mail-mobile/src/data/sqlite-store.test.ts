// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/data/sqlite-store.test.ts
// Responsibility:   Implements sqlite-store.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email } from '@nexus-mail/jmap-client';
import type { PendingOperation } from '@nexus-mail/sync';
import { beforeEach, describe, expect, it } from 'vitest';
import { BodyCache } from './body-cache';
import { migrate, type SqlDatabase, SqliteStore } from './sqlite-store';
import { memoryDatabase } from './test-database';

let database: SqlDatabase;
let store: SqliteStore;

beforeEach(async () => {
  database = memoryDatabase();
  await migrate(database);
  store = new SqliteStore(database);
});

const operation = (id: string, createdAt: number): PendingOperation => ({
  id,
  type: 'Email',
  objectId: 'e1',
  patch: { 'keywords/$seen': true },
  destroy: false,
  createdAt,
  attempts: 0,
});

describe('SqliteStore objects', () => {
  it('stores, reads, updates and removes objects by type', async () => {
    await store.put('Email', [
      { id: 'a', subject: 'Jeden' },
      { id: 'b', subject: 'Dwa' },
    ]);
    await store.put('Mailbox', [{ id: 'a', name: 'Inbox' }]);
    expect(await store.get('Email', 'a')).toEqual({ id: 'a', subject: 'Jeden' });
    expect((await store.all('Email')).map((object) => object.id).sort()).toEqual(['a', 'b']);
    await store.put('Email', [{ id: 'a', subject: 'Zmieniony' }]);
    expect((await store.get('Email', 'a'))?.['subject']).toBe('Zmieniony');
    await store.remove('Email', ['a']);
    expect(await store.get('Email', 'a')).toBeUndefined();
    expect(await store.get('Mailbox', 'a')).toBeDefined();
  });

  it('does nothing for empty lists', async () => {
    await store.put('Email', []);
    await store.remove('Email', []);
    expect(await store.all('Email')).toEqual([]);
  });

  it('keeps JMAP states and clears a type with its state', async () => {
    expect(await store.state('Email')).toBeNull();
    await store.setState('Email', 's1');
    await store.setState('Email', 's2');
    await store.put('Email', [{ id: 'a' }]);
    expect(await store.state('Email')).toBe('s2');
    await store.clear('Email');
    expect(await store.state('Email')).toBeNull();
    expect(await store.all('Email')).toEqual([]);
    await store.setState('Email', null);
    expect(await store.state('Email')).toBeNull();
  });
});

describe('SqliteStore queue', () => {
  it('returns operations in the order they were made', async () => {
    await store.enqueue(operation('b', 2));
    await store.enqueue(operation('a', 1));
    await store.enqueue(operation('c', 2));
    expect((await store.pending()).map((entry) => entry.id)).toEqual(['a', 'b', 'c']);
  });

  it('completes and counts retries', async () => {
    await store.enqueue(operation('a', 1));
    await store.retry('a');
    await store.retry('a');
    await store.retry('missing');
    expect((await store.pending())[0]?.attempts).toBe(2);
    await store.complete('a');
    expect(await store.pending()).toEqual([]);
  });

  it('wipes everything', async () => {
    await store.put('Email', [{ id: 'a' }]);
    await store.setState('Email', 's');
    await store.enqueue(operation('a', 1));
    await new BodyCache(database).put({ id: 'a' } as Email);
    await store.wipe();
    expect(await store.all('Email')).toEqual([]);
    expect(await store.pending()).toEqual([]);
    expect(await new BodyCache(database).get('a')).toBeUndefined();
  });
});

describe('BodyCache', () => {
  it('keeps the most recently opened messages', async () => {
    let clock = 0;
    const cache = new BodyCache(database, () => (clock += 1), 2);
    for (const id of ['a', 'b', 'c']) await cache.put({ id, subject: id } as Email);
    expect(await cache.get('a')).toBeUndefined();
    expect((await cache.get('c'))?.subject).toBe('c');
    await cache.put({ id: 'b', subject: 'b2' } as Email);
    await cache.put({ id: 'd', subject: 'd' } as Email);
    expect(await cache.get('c')).toBeUndefined();
    expect((await cache.get('b'))?.subject).toBe('b2');
  });

  it('forgets messages that were deleted', async () => {
    const cache = new BodyCache(database);
    await cache.put({ id: 'a' } as Email);
    await cache.remove([]);
    await cache.remove(['a']);
    expect(await cache.get('a')).toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
