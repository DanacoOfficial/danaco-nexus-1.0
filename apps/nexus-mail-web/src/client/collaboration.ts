// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/collaboration.ts
// Responsibility:   Implements collaboration.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type AddressBook,
  type Calendar,
  type CalendarApi,
  type CalendarEvent,
  type ContactCard,
  type ContactsApi,
  type DirectoryEntry,
  type JmapClient,
  type Note,
  type NoteFolder,
  type NotesApi,
  PrincipalsApi,
} from '@nexus-mail/jmap-client';
import {
  addressBookBackend,
  calendarEventBackend,
  calendarListBackend,
  CollectionReplica,
  contactCardBackend,
  directoryBackend,
  noteBackend,
  noteFolderBackend,
  type Store,
} from '@nexus-mail/sync';
import {
  CalendarController,
  ContactsController,
  type FeedContent,
  NotesController,
} from '@nexus-mail/client-core';

const HIDDEN_FEEDS_KEY = 'nm-hidden-feeds';

export interface Collaboration {
  planner: CalendarController | null;
  people: ContactsController | null;
  notes: NotesController;
  principals: PrincipalsApi | null;
}

/** Reads a calendar from the web through the server of the app, which checks the address (never from the browser). */
export async function readFeedThroughServer(url: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const response = await fetchImpl(`/api/calendar-feed?url=${encodeURIComponent(url)}`, {
    headers: { 'x-requested-with': 'nexus' },
  });
  if (!response.ok) throw new Error(`feed answered ${String(response.status)}`);
  return response.text();
}

function hiddenFeeds(storage: Pick<Storage, 'getItem' | 'setItem'>) {
  return {
    read: (): string[] => {
      try {
        const parsed: unknown = JSON.parse(storage.getItem(HIDDEN_FEEDS_KEY) ?? '[]');
        return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
      } catch {
        return [];
      }
    },
    write: (ids: string[]): void => {
      try {
        storage.setItem(HIDDEN_FEEDS_KEY, JSON.stringify(ids));
      } catch {
        // Storage may be refused (private window); the choice then lasts until the page is closed.
      }
    },
  };
}

/** The offline copies of calendar, contacts and notes, and the controllers that show and change them. */
export async function createCollaboration(
  client: JmapClient,
  store: Store,
  parts: { calendar: CalendarApi | null; contacts: ContactsApi | null; notes: NotesApi },
  storage: Pick<Storage, 'getItem' | 'setItem'>,
): Promise<Collaboration> {
  const principals = await PrincipalsApi.open(client).catch(() => null);
  const { calendar, contacts } = parts;
  const planner = calendar
    ? new CalendarController({
        api: calendar,
        calendars: new CollectionReplica<Calendar>('Calendar', calendarListBackend(calendar), store),
        events: new CollectionReplica<CalendarEvent>('CalendarEvent', calendarEventBackend(calendar), store),
        readFeed: (url) => readFeedThroughServer(url),
        readFeedCache: async () => (await store.all('CalendarFeed')) as unknown as FeedContent[],
        writeFeedCache: async (feeds) => {
          await store.clear('CalendarFeed');
          await store.put('CalendarFeed', feeds as never);
        },
        hiddenFeeds: hiddenFeeds(storage),
      })
    : null;
  const people = contacts
    ? new ContactsController({
        api: contacts,
        principals,
        books: new CollectionReplica<AddressBook>('AddressBook', addressBookBackend(contacts), store),
        cards: new CollectionReplica<ContactCard>('ContactCard', contactCardBackend(contacts), store),
        people: new CollectionReplica<DirectoryEntry>(
          'Directory',
          principals
            ? directoryBackend(principals)
            : {
                pull: () => Promise.reject(new Error('no directory')),
                push: () => Promise.resolve({ created: {}, failures: {} }),
              },
          store,
        ),
      })
    : null;
  const notes = new NotesController({
    api: parts.notes,
    notes: new CollectionReplica<Note>('Note', noteBackend(parts.notes), store),
    folders: new CollectionReplica<NoteFolder>('NoteFolder', noteFolderBackend(parts.notes), store),
  });
  return { planner, people, notes, principals };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
