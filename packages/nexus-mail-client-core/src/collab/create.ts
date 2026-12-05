// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/create.ts
// Responsibility:   Implements create.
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
  JmapNetworkError,
  type Note,
  type NoteFolder,
  type NotesApi,
  PrincipalsApi,
} from '@nexus-mail/jmap-client';
import {
  addressBookBackend,
  calendarEventBackend,
  calendarListBackend,
  type CollectionBackend,
  CollectionReplica,
  contactCardBackend,
  directoryBackend,
  type Identified,
  noteBackend,
  noteFolderBackend,
  type Store,
} from '@nexus-mail/sync';
import { NeedsConnectionError } from '../errors.js';
import { CalendarController, type FeedContent } from './calendar-controller.js';
import { ContactsController } from './contacts-controller.js';
import { NotesController } from './notes-controller.js';

const HIDDEN_FEEDS_KEY = 'nm-hidden-feeds';

export interface Collaboration {
  planner: CalendarController | null;
  people: ContactsController | null;
  notes: NotesController;
  principals: PrincipalsApi | null;
}

export interface CollaborationOptions {
  /** Small key-value storage of the app (`localStorage`, or the key-value store of the phone). */
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  /** Reads the text behind the address of a calendar on the web. */
  readFeed: (url: string) => Promise<string>;
}

function hiddenFeeds(storage: CollaborationOptions['storage']) {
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
        // Storage may be refused; the choice then lasts until the app is closed.
      }
    },
  };
}

function feedCache(store: Store) {
  return {
    readFeedCache: async () => (await store.all('CalendarFeed')) as unknown as FeedContent[],
    writeFeedCache: async (feeds: FeedContent[]) => {
      await store.clear('CalendarFeed');
      await store.put('CalendarFeed', feeds as never);
    },
  };
}

/** The offline copies of calendar, contacts and notes, and the controllers that show and change them. */
export async function createCollaboration(
  client: JmapClient,
  store: Store,
  parts: { calendar: CalendarApi | null; contacts: ContactsApi | null; notes: NotesApi },
  options: CollaborationOptions,
): Promise<Collaboration> {
  const principals = await PrincipalsApi.open(client).catch(() => null);
  const { calendar, contacts } = parts;
  const planner = calendar
    ? new CalendarController({
        api: calendar,
        calendars: new CollectionReplica<Calendar>('Calendar', calendarListBackend(calendar), store),
        events: new CollectionReplica<CalendarEvent>('CalendarEvent', calendarEventBackend(calendar), store),
        readFeed: options.readFeed,
        ...feedCache(store),
        hiddenFeeds: hiddenFeeds(options.storage),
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

const noConnection = (): Promise<never> => Promise.reject(new JmapNetworkError(new Error('no connection')));
const needsConnection = (): Promise<never> => Promise.reject(new NeedsConnectionError());

function down<T extends Identified>(): CollectionBackend<T> {
  return { pull: noConnection, push: noConnection };
}

/**
 * The same controllers over the copy on this device only, for an app that starts without the server: they read what
 * was kept, queue every change, and changes of calendars and books that need the server say so.
 */
export function offlineCollaboration(store: Store, options: CollaborationOptions): Collaboration {
  const stub = new Proxy({}, { get: () => needsConnection }) as never;
  const planner = new CalendarController({
    api: stub,
    calendars: new CollectionReplica<Calendar>('Calendar', down(), store),
    events: new CollectionReplica<CalendarEvent>('CalendarEvent', down(), store),
    readFeed: noConnection,
    ...feedCache(store),
    hiddenFeeds: hiddenFeeds(options.storage),
  });
  const people = new ContactsController({
    api: stub,
    principals: null,
    books: new CollectionReplica<AddressBook>('AddressBook', down(), store),
    cards: new CollectionReplica<ContactCard>('ContactCard', down(), store),
    people: new CollectionReplica<DirectoryEntry>('Directory', down(), store),
  });
  const notes = new NotesController({
    api: stub,
    notes: new CollectionReplica<Note>('Note', down(), store),
    folders: new CollectionReplica<NoteFolder>('NoteFolder', down(), store),
  });
  return { planner, people, notes, principals: null };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
