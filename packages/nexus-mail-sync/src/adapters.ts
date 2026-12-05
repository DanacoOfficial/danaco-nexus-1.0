// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-sync/src/adapters.ts
// Responsibility:   Implements adapters.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type Calendar,
  type CalendarApi,
  type CalendarEvent,
  type ContactCard,
  type ContactsApi,
  JmapMethodError,
  JmapNetworkError,
  type Note,
  type NoteDraft,
  type NoteFolder,
  type NotesApi,
  type AddressBook,
  type DirectoryEntry,
  type PrincipalsApi,
  type EventInput,
  type ContactInput,
} from '@nexus-mail/jmap-client';
import type { CollectionBackend, PullResult, PushBatch, PushResult } from './collection.js';

type EventsApi = Pick<CalendarApi, 'allObjects' | 'eventChanges' | 'eventsById' | 'setEvents'>;
type CardsApi = Pick<ContactsApi, 'allCards' | 'cardChanges' | 'cardsById' | 'setCards'>;
type NoteStore = Pick<
  NotesApi,
  'snapshot' | 'changes' | 'notesAmong' | 'save' | 'setPinned' | 'move' | 'remove' | 'folders'
>;

const hasParticipants = (event: { participants?: unknown } | undefined): boolean =>
  event?.participants !== undefined &&
  event.participants !== null &&
  Object.keys(event.participants).length > 0;

const NOTHING: PushResult<never> = { created: {}, failures: {} };

/** A collection that is only read: the changes people make to it are made online, not queued. */
function readOnly<T extends { id: string }>(
  load: () => Promise<{ state: string; list: T[] }>,
): CollectionBackend<T> {
  return {
    async pull() {
      const loaded = await load();
      return { state: loaded.state, upserts: loaded.list, removed: [], replaceAll: true, hasMore: false };
    },
    push: () => Promise.resolve(NOTHING),
  };
}

export function calendarListBackend(api: Pick<CalendarApi, 'calendarList'>): CollectionBackend<Calendar> {
  return readOnly(() => api.calendarList());
}

export function addressBookBackend(
  api: Pick<ContactsApi, 'addressBookList'>,
): CollectionBackend<AddressBook> {
  return readOnly(() => api.addressBookList());
}

export function noteFolderBackend(api: Pick<NotesApi, 'folders'>): CollectionBackend<NoteFolder> {
  return readOnly(async () => ({ state: 'folders', list: await api.folders() }));
}

export function directoryBackend(
  api: Pick<PrincipalsApi, 'directory'>,
  limit = 500,
): CollectionBackend<DirectoryEntry> {
  return readOnly(async () => ({ state: 'directory', list: await api.directory('', limit) }));
}

/** Events, series and tasks of the calendars: pulled with `CalendarEvent/changes`, pushed in one `set`. */
export function calendarEventBackend(api: EventsApi): CollectionBackend<CalendarEvent> {
  return {
    async pull(since): Promise<PullResult<CalendarEvent>> {
      if (since === null) {
        const everything = await api.allObjects();
        return {
          state: everything.state,
          upserts: everything.list,
          removed: [],
          replaceAll: true,
          hasMore: false,
        };
      }
      const changes = await api.eventChanges(since);
      const ids = [...changes.created, ...changes.updated];
      const fetched = ids.length > 0 ? (await api.eventsById(ids)).list : [];
      return {
        state: changes.newState,
        upserts: fetched,
        removed: changes.destroyed,
        replaceAll: false,
        hasMore: changes.hasMoreChanges,
      };
    },

    async push(batch: PushBatch<CalendarEvent>): Promise<PushResult<CalendarEvent>> {
      const notify = [
        ...batch.create.map((entry) => entry.value),
        ...batch.update.map((entry) => entry.current),
        ...batch.destroy.map((entry) => entry.current),
      ].some(hasParticipants);
      const outcome = await api.setEvents(
        {
          ...(batch.create.length > 0
            ? {
                create: Object.fromEntries(
                  batch.create.map((entry) => [entry.id, entry.value as EventInput]),
                ),
              }
            : {}),
          ...(batch.update.length > 0
            ? { update: Object.fromEntries(batch.update.map((entry) => [entry.id, entry.patch])) }
            : {}),
          ...(batch.destroy.length > 0 ? { destroy: batch.destroy.map((entry) => entry.id) } : {}),
        },
        notify,
      );
      const realIds = Object.values(outcome.created);
      const stored = realIds.length > 0 ? (await api.eventsById(realIds)).list : [];
      const created: Record<string, CalendarEvent> = {};
      for (const [localId, realId] of Object.entries(outcome.created)) {
        const event = stored.find((entry) => entry.id === realId);
        if (event) created[localId] = event;
      }
      return {
        created,
        failures: Object.fromEntries(
          Object.entries(outcome.failures).map(([id, failure]) => [id, failure.type]),
        ),
      };
    },
  };
}

export function contactCardBackend(api: CardsApi): CollectionBackend<ContactCard> {
  return {
    async pull(since): Promise<PullResult<ContactCard>> {
      if (since === null) {
        const everything = await api.allCards();
        return {
          state: everything.state,
          upserts: everything.list,
          removed: [],
          replaceAll: true,
          hasMore: false,
        };
      }
      const changes = await api.cardChanges(since);
      const ids = [...changes.created, ...changes.updated];
      const fetched = ids.length > 0 ? (await api.cardsById(ids)).list : [];
      return {
        state: changes.newState,
        upserts: fetched,
        removed: changes.destroyed,
        replaceAll: false,
        hasMore: changes.hasMoreChanges,
      };
    },

    async push(batch: PushBatch<ContactCard>): Promise<PushResult<ContactCard>> {
      const outcome = await api.setCards({
        ...(batch.create.length > 0
          ? {
              create: Object.fromEntries(
                batch.create.map((entry) => [entry.id, entry.value as ContactInput]),
              ),
            }
          : {}),
        ...(batch.update.length > 0
          ? { update: Object.fromEntries(batch.update.map((entry) => [entry.id, entry.patch])) }
          : {}),
        ...(batch.destroy.length > 0 ? { destroy: batch.destroy.map((entry) => entry.id) } : {}),
      });
      const realIds = Object.values(outcome.created);
      const stored = realIds.length > 0 ? (await api.cardsById(realIds)).list : [];
      const created: Record<string, ContactCard> = {};
      for (const [localId, realId] of Object.entries(outcome.created)) {
        const card = stored.find((entry) => entry.id === realId);
        if (card) created[localId] = card;
      }
      return {
        created,
        failures: Object.fromEntries(
          Object.entries(outcome.failures).map(([id, failure]) => [id, failure.type]),
        ),
      };
    },
  };
}

function draftOf(note: Omit<Note, 'emailId' | 'updatedAt'> & { id: string }): NoteDraft {
  return {
    id: note.id,
    title: note.title,
    html: note.html,
    text: note.text,
    tags: note.tags,
    pinned: note.pinned,
    links: note.links,
    folderId: note.folderId,
  };
}

const KEEPS_MESSAGE = new Set(['pinned', 'folderId']);

/**
 * Notes are messages, so an edit stores a new message: the replica key is the stable note id and the
 * message ids of the server are mapped back through `emailId` (the notes the replica already holds).
 */
export function noteBackend(api: NoteStore): CollectionBackend<Note> {
  return {
    async pull(since, known): Promise<PullResult<Note>> {
      if (since === null) {
        const snapshot = await api.snapshot();
        return {
          state: snapshot.state,
          upserts: snapshot.notes,
          removed: [],
          replaceAll: true,
          hasMore: false,
        };
      }
      const changes = await api.changes(since);
      const found = await api.notesAmong([...changes.created, ...changes.updated]);
      const kept = new Set(found.notes.map((note) => note.id));
      const gone = new Set([...changes.destroyed, ...found.others]);
      return {
        state: changes.newState,
        upserts: found.notes,
        removed: known.filter((note) => gone.has(note.emailId) && !kept.has(note.id)).map((note) => note.id),
        replaceAll: false,
        hasMore: changes.hasMoreChanges,
      };
    },

    async push(batch: PushBatch<Note>): Promise<PushResult<Note>> {
      const result: PushResult<Note> = { created: {}, failures: {} };
      const attempt = async (id: string, work: () => Promise<void>) => {
        try {
          await work();
        } catch (error) {
          if (error instanceof JmapNetworkError) throw error;
          result.failures[id] = error instanceof JmapMethodError ? error.type : 'failed';
        }
      };
      for (const entry of batch.create)
        await attempt(entry.id, async () => {
          result.created[entry.id] = await api.save(draftOf({ ...entry.value, id: entry.id }));
        });
      for (const entry of batch.update)
        await attempt(entry.id, async () => {
          const keys = Object.keys(entry.patch);
          if (keys.every((key) => KEEPS_MESSAGE.has(key))) {
            if ('pinned' in entry.patch) await api.setPinned(entry.current.emailId, entry.current.pinned);
            if ('folderId' in entry.patch) await api.move(entry.current.emailId, entry.current.folderId);
            return;
          }
          result.created[entry.id] = await api.save(draftOf(entry.current), entry.current.emailId);
        });
      for (const entry of batch.destroy)
        await attempt(entry.id, async () => {
          if (entry.current) await api.remove(entry.current.emailId);
        });
      return result;
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
