// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/adapters.test.ts
// Responsibility:   Implements adapters.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapNetworkError, type Note } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import {
  addressBookBackend,
  calendarEventBackend,
  calendarListBackend,
  contactCardBackend,
  directoryBackend,
  noteBackend,
  noteFolderBackend,
} from './adapters.js';
import { CollectionReplica } from './collection.js';
import { MemoryStore } from './store.js';

const changes = (extra: Record<string, unknown>) => ({
  accountId: 'a1',
  oldState: 's0',
  newState: 's1',
  hasMoreChanges: false,
  created: [],
  updated: [],
  destroyed: [],
  ...extra,
});

describe('calendar events', () => {
  const event = { id: 'e1', calendarIds: { c1: true as const }, title: 'Spotkanie' };

  function api(overrides: Record<string, unknown> = {}) {
    return {
      allObjects: vi.fn(() => Promise.resolve({ accountId: 'a1', state: 'v1', list: [event], notFound: [] })),
      eventChanges: vi.fn(() =>
        Promise.resolve(changes({ newState: 'v2', created: ['e2'], updated: ['e1'], destroyed: ['e0'] })),
      ),
      eventsById: vi.fn((ids: readonly string[]) =>
        Promise.resolve({
          accountId: 'a1',
          state: 'v2',
          list: ids.map((id) => ({ ...event, id })),
          notFound: [],
        }),
      ),
      setEvents: vi.fn(() => Promise.resolve({ created: {}, failures: {} })),
      ...overrides,
    } as never as Parameters<typeof calendarEventBackend>[0] & Record<string, ReturnType<typeof vi.fn>>;
  }

  it('pulls everything first and changes afterwards', async () => {
    const backend = calendarEventBackend(api());
    expect(await backend.pull(null, [])).toEqual({
      state: 'v1',
      upserts: [event],
      removed: [],
      replaceAll: true,
      hasMore: false,
    });
    const next = await backend.pull('v1', []);
    expect(next).toMatchObject({ state: 'v2', removed: ['e0'], replaceAll: false, hasMore: false });
    expect(next.upserts.map((object) => object.id)).toEqual(['e2', 'e1']);
  });

  it('does not ask for objects when nothing was created or updated', async () => {
    const quiet = api({ eventChanges: vi.fn(() => Promise.resolve(changes({ destroyed: ['e0'] }))) });
    const next = await calendarEventBackend(quiet).pull('v1', []);
    expect(next.upserts).toEqual([]);
    expect(quiet['eventsById']).not.toHaveBeenCalled();
  });

  it('pushes in one request and tells the participants only when there are any', async () => {
    const server = api({
      setEvents: vi.fn(() =>
        Promise.resolve({ created: { local: 'srv' }, failures: { e1: { type: 'forbidden' } } }),
      ),
    });
    const backend = calendarEventBackend(server);
    const result = await backend.push({
      create: [{ id: 'local', value: { calendarIds: { c1: true }, title: 'Nowe' } }],
      update: [{ id: 'e1', patch: { title: 'x' }, current: event }],
      destroy: [{ id: 'e9', current: undefined }],
    });
    expect(result.created['local']?.id).toBe('srv');
    expect(result.failures).toEqual({ e1: 'forbidden' });
    expect(server['setEvents']).toHaveBeenCalledWith(
      {
        create: { local: { calendarIds: { c1: true }, title: 'Nowe' } },
        update: { e1: { title: 'x' } },
        destroy: ['e9'],
      },
      false,
    );
    const guests = { ...event, participants: { p: { calendarAddress: 'mailto:a@x.pl' } } };
    await backend.push({
      create: [],
      update: [{ id: 'e1', patch: { title: 'y' }, current: guests }],
      destroy: [],
    });
    expect(server['setEvents']).toHaveBeenLastCalledWith({ update: { e1: { title: 'y' } } }, true);
  });

  it('works through a replica: offline edits reach the server later', async () => {
    const server = api();
    const replica = new CollectionReplica('CalendarEvent', calendarEventBackend(server), new MemoryStore());
    await replica.sync();
    await replica.update('e1', { title: 'Zmiana' });
    expect((await replica.get('e1'))?.title).toBe('Zmiana');
    await replica.flush();
    expect(server['setEvents']).toHaveBeenCalledWith({ update: { e1: { title: 'Zmiana' } } }, false);
  });
});

describe('contact cards', () => {
  const card = { id: 'k1', addressBookIds: { b1: true as const }, name: { full: 'Anna' } };

  function api() {
    return {
      allCards: vi.fn(() => Promise.resolve({ accountId: 'a1', state: 'k1', list: [card], notFound: [] })),
      cardChanges: vi.fn(() =>
        Promise.resolve(
          changes({ newState: 'k2', updated: ['k1'], destroyed: ['k0'], hasMoreChanges: true }),
        ),
      ),
      cardsById: vi.fn((ids: readonly string[]) =>
        Promise.resolve({
          accountId: 'a1',
          state: 'k2',
          list: ids.map((id) => ({ ...card, id })),
          notFound: [],
        }),
      ),
      setCards: vi.fn(() =>
        Promise.resolve({ created: { n: 'k7' }, failures: { k1: { type: 'notFound' } } }),
      ),
    } as never as Parameters<typeof contactCardBackend>[0] & Record<string, ReturnType<typeof vi.fn>>;
  }

  it('pulls and pushes cards', async () => {
    const server = api();
    const backend = contactCardBackend(server);
    expect((await backend.pull(null, [])).replaceAll).toBe(true);
    expect(await backend.pull('k1', [])).toMatchObject({ state: 'k2', removed: ['k0'], hasMore: true });
    const result = await backend.push({
      create: [{ id: 'n', value: { addressBookIds: { b1: true } } }],
      update: [{ id: 'k1', patch: { name: null }, current: card }],
      destroy: [{ id: 'k3', current: undefined }],
    });
    expect(result.created['n']?.id).toBe('k7');
    expect(result.failures).toEqual({ k1: 'notFound' });
    expect(server['setCards']).toHaveBeenCalledWith({
      create: { n: { addressBookIds: { b1: true } } },
      update: { k1: { name: null } },
      destroy: ['k3'],
    });
  });
});

describe('lists read from the server', () => {
  it('replace the copy at every pull and queue nothing', async () => {
    const calendars = calendarListBackend({
      calendarList: () =>
        Promise.resolve({
          accountId: 'a1',
          state: 'c1',
          list: [{ id: 'c1', name: 'Praca', isSubscribed: true, sortOrder: 0 }],
          notFound: [],
        }),
    });
    expect(await calendars.pull(null, [])).toMatchObject({ state: 'c1', replaceAll: true });
    expect(await calendars.push({ create: [], update: [], destroy: [] })).toEqual({
      created: {},
      failures: {},
    });
    const books = addressBookBackend({
      addressBookList: () => Promise.resolve({ accountId: 'a1', state: 'b1', list: [], notFound: [] }),
    });
    expect((await books.pull('b1', [])).state).toBe('b1');
    const folders = noteFolderBackend({
      folders: () => Promise.resolve([{ id: 'f1', name: 'Notes', parentId: null }]),
    });
    expect((await folders.pull('x', [])).upserts).toHaveLength(1);
    const people = directoryBackend({ directory: vi.fn(() => Promise.resolve([])) });
    expect((await people.pull(null, [])).state).toBe('directory');
  });
});

describe('notes', () => {
  const note: Note = {
    id: 'n1',
    emailId: 'm1',
    folderId: 'f1',
    title: 'Zakupy',
    html: '<p>mleko</p>',
    text: 'mleko',
    tags: ['dom'],
    pinned: false,
    links: [],
    updatedAt: '2026-10-01T10:00:00Z',
  };

  function api() {
    return {
      snapshot: vi.fn(() => Promise.resolve({ state: 'm1', folders: [], notes: [note] })),
      changes: vi.fn(() =>
        Promise.resolve(changes({ newState: 'm2', created: ['m5'], updated: [], destroyed: ['m1'] })),
      ),
      notesAmong: vi.fn(() =>
        Promise.resolve({ notes: [{ ...note, emailId: 'm5' }], others: [], state: 'm2' }),
      ),
      save: vi.fn((draft: { id: string }) => Promise.resolve({ ...note, id: draft.id, emailId: 'm9' })),
      setPinned: vi.fn(() => Promise.resolve()),
      move: vi.fn(() => Promise.resolve()),
      remove: vi.fn(() => Promise.resolve()),
      folders: vi.fn(() => Promise.resolve([])),
    } as never as Parameters<typeof noteBackend>[0] & Record<string, ReturnType<typeof vi.fn>>;
  }

  it('does not remove a note whose message was replaced by an edit', async () => {
    const backend = noteBackend(api());
    expect((await backend.pull(null, [])).upserts).toEqual([note]);
    const next = await backend.pull('m1', [note]);
    expect(next.removed).toEqual([]);
    expect(next.upserts[0]?.emailId).toBe('m5');
  });

  it('removes a note whose message was destroyed or moved out of the folders', async () => {
    const gone = api();
    gone['notesAmong'] = vi.fn(() => Promise.resolve({ notes: [], others: ['m2'], state: 'm2' })) as never;
    const backend = noteBackend(gone);
    const second = { ...note, id: 'n2', emailId: 'm2' };
    const next = await backend.pull('m1', [note, second]);
    expect(next.removed.sort()).toEqual(['n1', 'n2']);
  });

  it('saves new notes, rewrites edited ones and removes deleted ones', async () => {
    const server = api();
    const backend = noteBackend(server);
    const result = await backend.push({
      create: [
        { id: 'n7', value: { ...note, id: undefined, emailId: 'm0', updatedAt: 'x' } as Omit<Note, 'id'> },
      ],
      update: [{ id: 'n1', patch: { title: 'Nowy tytuł' }, current: { ...note, title: 'Nowy tytuł' } }],
      destroy: [
        { id: 'n3', current: { ...note, id: 'n3', emailId: 'm3' } },
        { id: 'n4', current: undefined },
      ],
    });
    expect(result.created['n7']?.emailId).toBe('m9');
    expect(result.created['n1']?.emailId).toBe('m9');
    expect(server['save']).toHaveBeenCalledTimes(2);
    expect(server['save']).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'n1', title: 'Nowy tytuł' }),
      'm1',
    );
    expect(server['remove']).toHaveBeenCalledTimes(1);
    expect(server['remove']).toHaveBeenCalledWith('m3');
  });

  it('pins and moves without rewriting the message', async () => {
    const server = api();
    const backend = noteBackend(server);
    await backend.push({
      create: [],
      update: [
        {
          id: 'n1',
          patch: { pinned: true, folderId: 'f2' },
          current: { ...note, pinned: true, folderId: 'f2' },
        },
      ],
      destroy: [],
    });
    expect(server['setPinned']).toHaveBeenCalledWith('m1', true);
    expect(server['move']).toHaveBeenCalledWith('m1', 'f2');
    expect(server['save']).not.toHaveBeenCalled();
  });

  it('reports a refused note by its id and lets a lost connection pass', async () => {
    const refusing = api();
    refusing['save'] = vi.fn(() => Promise.reject(new Error('boom'))) as never;
    const result = await noteBackend(refusing).push({
      create: [],
      update: [{ id: 'n1', patch: { title: 'x' }, current: note }],
      destroy: [],
    });
    expect(result.failures).toEqual({ n1: 'failed' });
    const offline = api();
    offline['remove'] = vi.fn(() => Promise.reject(new JmapNetworkError(new Error('x')))) as never;
    await expect(
      noteBackend(offline).push({ create: [], update: [], destroy: [{ id: 'n1', current: note }] }),
    ).rejects.toBeInstanceOf(JmapNetworkError);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
