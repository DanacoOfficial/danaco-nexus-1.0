// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/collaboration.test.ts
// Responsibility:   Implements collaboration.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { JmapClient } from '@nexus-mail/jmap-client';
import type { Store } from '@nexus-mail/sync';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface ReplicaCall {
  kind: string;
  backend: { pull?: () => Promise<unknown>; push?: () => Promise<unknown> };
  store: unknown;
}

const mocks = vi.hoisted(() => ({
  principalsOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  replicas: [] as ReplicaCall[],
  planner: [] as Record<string, unknown>[],
  people: [] as Record<string, unknown>[],
  notes: [] as Record<string, unknown>[],
}));

vi.mock('@nexus-mail/jmap-client', async (original) => ({
  ...(await original<typeof import('@nexus-mail/jmap-client')>()),
  PrincipalsApi: { open: mocks.principalsOpen },
}));
vi.mock('@nexus-mail/sync', async (original) => ({
  ...(await original<typeof import('@nexus-mail/sync')>()),
  CollectionReplica: class {
    constructor(kind: string, backend: ReplicaCall['backend'], store: unknown) {
      mocks.replicas.push({ kind, backend, store });
    }
  },
  calendarListBackend: (api: unknown) => ({ backend: 'calendars', api }),
  calendarEventBackend: (api: unknown) => ({ backend: 'events', api }),
  addressBookBackend: (api: unknown) => ({ backend: 'books', api }),
  contactCardBackend: (api: unknown) => ({ backend: 'cards', api }),
  directoryBackend: (api: unknown) => ({ backend: 'directory', api }),
  noteBackend: (api: unknown) => ({ backend: 'notes', api }),
  noteFolderBackend: (api: unknown) => ({ backend: 'folders', api }),
}));
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  CalendarController: class {
    constructor(options: Record<string, unknown>) {
      mocks.planner.push(options);
    }
  },
  ContactsController: class {
    constructor(options: Record<string, unknown>) {
      mocks.people.push(options);
    }
  },
  NotesController: class {
    constructor(options: Record<string, unknown>) {
      mocks.notes.push(options);
    }
  },
}));

const { createCollaboration, readFeedThroughServer } = await import('./collaboration');

const client = {} as JmapClient;
const calendar = { name: 'calendar' } as never;
const contacts = { name: 'contacts' } as never;
const notesApi = { name: 'notes' } as never;

const store = {
  all: vi.fn<(kind: string) => Promise<unknown[]>>(),
  clear: vi.fn<(kind: string) => Promise<void>>(),
  put: vi.fn<(kind: string, rows: unknown) => Promise<void>>(),
};

function storage(initial: string | null = null) {
  return { getItem: vi.fn(() => initial), setItem: vi.fn() };
}

beforeEach(() => {
  mocks.replicas.length = 0;
  mocks.planner.length = 0;
  mocks.people.length = 0;
  mocks.notes.length = 0;
  mocks.principalsOpen.mockReset().mockResolvedValue({ name: 'principals' });
  store.all.mockReset().mockResolvedValue([{ url: 'u' }]);
  store.clear.mockReset().mockResolvedValue();
  store.put.mockReset().mockResolvedValue();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('reading a calendar feed', () => {
  it('goes through the server of the app with the address encoded', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('BEGIN:VCALENDAR', { status: 200 })));
    await expect(readFeedThroughServer('https://example.pl/a b.ics?x=1', fetchMock)).resolves.toBe('BEGIN:VCALENDAR');
    expect(fetchMock).toHaveBeenCalledWith('/api/calendar-feed?url=https%3A%2F%2Fexample.pl%2Fa%20b.ics%3Fx%3D1', {
      headers: { 'x-requested-with': 'nexus' },
    });
  });

  it('fails with the status the server gave', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('', { status: 502 })));
    await expect(readFeedThroughServer('https://example.pl/a.ics', fetchMock)).rejects.toThrow('feed answered 502');
  });

  it('uses the fetch of the page by default', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('x', { status: 200 })));
    vi.stubGlobal('fetch', fetchMock);
    await expect(readFeedThroughServer('https://example.pl/a.ics')).resolves.toBe('x');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('offline copies of calendar, contacts and notes', () => {
  const create = (parts: { calendar: unknown; contacts: unknown }, local = storage()) =>
    createCollaboration(client, store as unknown as Store, { ...parts, notes: notesApi } as never, local);

  it('builds all three controllers with a replica of each kind of data', async () => {
    const result = await create({ calendar, contacts });
    expect(result.principals).toEqual({ name: 'principals' });
    expect(result.planner).not.toBeNull();
    expect(result.people).not.toBeNull();
    expect(mocks.replicas.map((replica) => replica.kind)).toEqual([
      'Calendar',
      'CalendarEvent',
      'AddressBook',
      'ContactCard',
      'Directory',
      'Note',
      'NoteFolder',
    ]);
    expect(mocks.replicas.every((replica) => replica.store === store)).toBe(true);
    expect(mocks.replicas.find((replica) => replica.kind === 'Directory')?.backend).toEqual({
      backend: 'directory',
      api: { name: 'principals' },
    });
  });

  it('leaves out the calendar and the contacts the server does not offer', async () => {
    const result = await create({ calendar: null, contacts: null });
    expect(result.planner).toBeNull();
    expect(result.people).toBeNull();
    expect(mocks.replicas.map((replica) => replica.kind)).toEqual(['Note', 'NoteFolder']);
  });

  it('carries on without principals, and the directory then has nobody to ask', async () => {
    mocks.principalsOpen.mockRejectedValue(new Error('no principals'));
    const result = await create({ calendar: null, contacts });
    expect(result.principals).toBeNull();
    const directory = mocks.replicas.find((replica) => replica.kind === 'Directory')!.backend;
    await expect(directory.pull?.()).rejects.toThrow('no directory');
    await expect(directory.push?.()).resolves.toEqual({ created: {}, failures: {} });
  });

  it('reads the feed through the server and keeps the cache of feeds in the store', async () => {
    await create({ calendar, contacts: null });
    const options = mocks.planner[0] as {
      readFeed: (url: string) => Promise<string>;
      readFeedCache: () => Promise<unknown>;
      writeFeedCache: (feeds: unknown[]) => Promise<void>;
    };
    const fetchMock = vi.fn(() => Promise.resolve(new Response('ics', { status: 200 })));
    vi.stubGlobal('fetch', fetchMock);
    await expect(options.readFeed('https://example.pl/a.ics')).resolves.toBe('ics');
    await expect(options.readFeedCache()).resolves.toEqual([{ url: 'u' }]);
    expect(store.all).toHaveBeenCalledWith('CalendarFeed');
    await options.writeFeedCache([{ url: 'v' }]);
    expect(store.clear).toHaveBeenCalledWith('CalendarFeed');
    expect(store.put).toHaveBeenCalledWith('CalendarFeed', [{ url: 'v' }]);
  });

  it('remembers the feeds the person hid, and ignores what cannot be read', async () => {
    const local = storage('["a","b",3]');
    await create({ calendar, contacts: null }, local);
    const hidden = (mocks.planner[0] as { hiddenFeeds: { read: () => string[]; write: (ids: string[]) => void } }).hiddenFeeds;
    expect(hidden.read()).toEqual(['a', 'b']);
    hidden.write(['a']);
    expect(local.setItem).toHaveBeenCalledWith('nm-hidden-feeds', '["a"]');
  });

  it('reads no hidden feeds from an empty, broken or foreign entry', async () => {
    for (const entry of [null, '{broken', '{"a":1}']) {
      mocks.planner.length = 0;
      await create({ calendar, contacts: null }, storage(entry));
      const hidden = (mocks.planner[0] as { hiddenFeeds: { read: () => string[] } }).hiddenFeeds;
      expect(hidden.read()).toEqual([]);
    }
  });

  it('keeps working when the browser refuses to store the hidden feeds', async () => {
    const local = storage();
    local.setItem.mockImplementation(() => {
      throw new Error('quota');
    });
    await create({ calendar, contacts: null }, local);
    const hidden = (mocks.planner[0] as { hiddenFeeds: { write: (ids: string[]) => void } }).hiddenFeeds;
    expect(() => {
      hidden.write(['a']);
    }).not.toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
