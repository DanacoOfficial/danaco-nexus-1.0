// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/adapters-edges.test.ts
// Responsibility:   Implements adapters-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapMethodError, type Note } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { calendarEventBackend, contactCardBackend, noteBackend } from './adapters.js';

const event = { id: 'e1', calendarIds: { c1: true as const }, title: 'Spotkanie' };
const card = { id: 'k1', addressBookIds: { b1: true as const }, name: { full: 'Anna' } };
const answer = (list: unknown[]) => Promise.resolve({ accountId: 'a1', state: 's', list, notFound: [] });

describe('calendar events with partial changes', () => {
  it('sends only the kinds of change it has and does not ask for objects it did not create', async () => {
    const setEvents = vi.fn(() => Promise.resolve({ created: {}, failures: {} }));
    const eventsById = vi.fn();
    const backend = calendarEventBackend({ setEvents, eventsById } as never);
    await backend.push({ create: [], update: [], destroy: [{ id: 'e1', current: event }] });
    expect(setEvents).toHaveBeenCalledWith({ destroy: ['e1'] }, false);
    expect(eventsById).not.toHaveBeenCalled();
  });

  it('leaves out an event the server says it created but does not return', async () => {
    const backend = calendarEventBackend({
      setEvents: () => Promise.resolve({ created: { local: 'srv' }, failures: {} }),
      eventsById: () => answer([]),
    } as never);
    const result = await backend.push({
      create: [{ id: 'local', value: { calendarIds: { c1: true }, title: 'Nowe' } }],
      update: [],
      destroy: [],
    });
    expect(result.created).toEqual({});
  });
});

describe('contact cards with partial changes', () => {
  it('asks for no cards when the server reports only removals', async () => {
    const cardsById = vi.fn();
    const backend = contactCardBackend({
      cardChanges: () =>
        Promise.resolve({
          accountId: 'a1',
          oldState: 'k1',
          newState: 'k2',
          hasMoreChanges: false,
          created: [],
          updated: [],
          destroyed: ['k0'],
        }),
      cardsById,
    } as never);
    expect(await backend.pull('k1', [])).toMatchObject({ upserts: [], removed: ['k0'] });
    expect(cardsById).not.toHaveBeenCalled();
  });

  it('sends only updates, or only removals, and fetches nothing when no card was created', async () => {
    const setCards = vi.fn(() => Promise.resolve({ created: {}, failures: {} }));
    const cardsById = vi.fn();
    const backend = contactCardBackend({ setCards, cardsById } as never);
    await backend.push({
      create: [],
      update: [{ id: 'k1', patch: { name: null }, current: card }],
      destroy: [],
    });
    expect(setCards).toHaveBeenLastCalledWith({ update: { k1: { name: null } } });
    await backend.push({ create: [], update: [], destroy: [{ id: 'k1', current: card }] });
    expect(setCards).toHaveBeenLastCalledWith({ destroy: ['k1'] });
    expect(cardsById).not.toHaveBeenCalled();
  });

  it('leaves out a card the server says it created but does not return', async () => {
    const backend = contactCardBackend({
      setCards: () => Promise.resolve({ created: { n: 'k7' }, failures: {} }),
      cardsById: () => answer([]),
    } as never);
    const result = await backend.push({
      create: [{ id: 'n', value: { addressBookIds: { b1: true } } }],
      update: [],
      destroy: [],
    });
    expect(result.created).toEqual({});
  });
});

describe('notes with partial changes', () => {
  const note: Note = {
    id: 'n1',
    emailId: 'm1',
    folderId: 'f1',
    title: 'Zakupy',
    html: '<p>mleko</p>',
    text: 'mleko',
    tags: [],
    pinned: false,
    links: [],
    updatedAt: '2026-10-01T10:00:00Z',
  };
  const store = () => ({
    save: vi.fn(),
    setPinned: vi.fn(() => Promise.resolve()),
    move: vi.fn(() => Promise.resolve()),
    remove: vi.fn(),
  });

  it('changes only the pin when only the pin changed', async () => {
    const server = store();
    await noteBackend(server as never).push({
      create: [],
      update: [{ id: 'n1', patch: { pinned: true }, current: { ...note, pinned: true } }],
      destroy: [],
    });
    expect(server.setPinned).toHaveBeenCalledWith('m1', true);
    expect(server.move).not.toHaveBeenCalled();
  });

  it('changes only the folder when only the folder changed', async () => {
    const server = store();
    await noteBackend(server as never).push({
      create: [],
      update: [{ id: 'n1', patch: { folderId: 'f2' }, current: { ...note, folderId: 'f2' } }],
      destroy: [],
    });
    expect(server.move).toHaveBeenCalledWith('m1', 'f2');
    expect(server.setPinned).not.toHaveBeenCalled();
  });

  it('reports a refusal of the server by its type', async () => {
    const server = store();
    server.save.mockRejectedValue(new JmapMethodError('Email/set', 'forbidden'));
    const result = await noteBackend(server as never).push({
      create: [],
      update: [{ id: 'n1', patch: { title: 'x' }, current: note }],
      destroy: [],
    });
    expect(result.failures).toEqual({ n1: 'forbidden' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
