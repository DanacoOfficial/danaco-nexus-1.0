// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/create.test.ts
// Responsibility:   Implements create.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { PrincipalsApi } from '@nexus-mail/jmap-client';
import { MemoryStore } from '@nexus-mail/sync';
import { describe, expect, it } from 'vitest';
import { NeedsConnectionError } from '../errors.js';
import { createCollaboration, offlineCollaboration } from './create.js';

const storage = (initial: Record<string, string> = {}, failing = false) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (failing) throw new Error('storage refused');
      data.set(key, value);
    },
  };
};

const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT',
  'UID:feed-1',
  'DTSTART:20261110T090000Z',
  'DTEND:20261110T100000Z',
  'SUMMARY:Z internetu',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

const clientWithPrincipals = (available: boolean) =>
  ({ accountId: () => (available ? Promise.resolve('acc1') : Promise.reject(new Error('no capability'))) }) as never;

const parts = (over: Record<string, unknown> = {}) => ({ calendar: {} as never, contacts: {} as never, notes: {} as never, ...over });

describe('collaboration with the server', () => {
  it('builds the three controllers and opens the directory of people when the server has one', async () => {
    const result = await createCollaboration(clientWithPrincipals(true), new MemoryStore(), parts(), {
      storage: storage(),
      readFeed: () => Promise.resolve(ICS),
    });
    expect(result.planner).not.toBeNull();
    expect(result.people).not.toBeNull();
    expect(result.principals).toBeInstanceOf(PrincipalsApi);
    expect(result.notes.snapshot()).toMatchObject({ loaded: false });
  });

  it('works without the directory, and without calendar or contacts when the account has none', async () => {
    const withoutDirectory = await createCollaboration(clientWithPrincipals(false), new MemoryStore(), parts(), {
      storage: storage(),
      readFeed: () => Promise.resolve(ICS),
    });
    expect(withoutDirectory.principals).toBeNull();
    expect(withoutDirectory.people).not.toBeNull();
    const bare = await createCollaboration(clientWithPrincipals(false), new MemoryStore(), parts({ calendar: null, contacts: null }), {
      storage: storage(),
      readFeed: () => Promise.resolve(ICS),
    });
    expect(bare).toMatchObject({ planner: null, people: null, principals: null });
  });

  it('keeps the calendars from the web in the offline copy and the hidden ones in the storage of the app', async () => {
    const store = new MemoryStore();
    const kept = storage({ 'nm-hidden-feeds': JSON.stringify(['f0', 7, 'f1']) });
    const { planner } = await createCollaboration(clientWithPrincipals(false), store, parts(), {
      storage: kept,
      readFeed: () => Promise.resolve(ICS),
    });
    expect(planner?.snapshot().hiddenFeeds).toEqual(['f0', 'f1']);
    await planner?.refreshFeeds([{ id: 'f1', url: 'https://example.pl/a.ics' } as never], true);
    expect(planner?.snapshot().feeds).toMatchObject([{ id: 'f1', events: [{ id: 'feed:f1:feed-1', title: 'Z internetu' }] }]);
    expect(await store.all('CalendarFeed')).toHaveLength(1);
    planner?.setFeedHidden('f0', false);
    planner?.setFeedHidden('f2', true);
    expect(JSON.parse(kept.data.get('nm-hidden-feeds') ?? '[]')).toEqual(['f1', 'f2']);
  });

  it('starts with the copy of the calendars from the web that was kept', async () => {
    const store = new MemoryStore();
    const first = await createCollaboration(clientWithPrincipals(false), store, parts(), { storage: storage(), readFeed: () => Promise.resolve(ICS) });
    await first.planner?.refreshFeeds([{ id: 'f1', url: 'u' } as never], true);
    const again = await createCollaboration(clientWithPrincipals(false), store, parts(), { storage: storage(), readFeed: () => Promise.reject(new Error('down')) });
    await again.planner?.start([{ id: 'f1', url: 'u' } as never]);
    expect(again.planner?.snapshot().feeds).toMatchObject([{ id: 'f1' }]);
  });

  it('reads damaged or foreign storage as no hidden calendars and survives a storage that refuses to write', async () => {
    for (const raw of ['{not json', '{"a":1}']) {
      const { planner } = await createCollaboration(clientWithPrincipals(false), new MemoryStore(), parts(), {
        storage: storage({ 'nm-hidden-feeds': raw }),
        readFeed: () => Promise.resolve(ICS),
      });
      expect(planner?.snapshot().hiddenFeeds).toEqual([]);
    }
    const { planner } = await createCollaboration(clientWithPrincipals(false), new MemoryStore(), parts(), {
      storage: storage({}, true),
      readFeed: () => Promise.resolve(ICS),
    });
    planner?.setFeedHidden('f1', true);
    expect(planner?.snapshot().hiddenFeeds).toEqual(['f1']);
  });
});

describe('collaboration without the server', () => {
  it('builds the controllers over the copy of the device only and finds the server unreachable at once', async () => {
    const result = offlineCollaboration(new MemoryStore(), { storage: storage(), readFeed: () => Promise.resolve(ICS) });
    expect(result.principals).toBeNull();
    await result.planner?.sync();
    expect(result.planner?.snapshot()).toMatchObject({ loaded: true, online: false });
  });

  it('asks for a connection for changes the server must make', async () => {
    const result = offlineCollaboration(new MemoryStore(), { storage: storage(), readFeed: () => Promise.resolve(ICS) });
    await expect(result.planner?.createCalendar('Nowy', '#fff')).rejects.toBeInstanceOf(NeedsConnectionError);
    await expect(result.planner?.refreshFeeds([{ id: 'f', url: 'u' } as never])).resolves.toBeUndefined();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
