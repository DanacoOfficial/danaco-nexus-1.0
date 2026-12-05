// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/contacts-controller.ts
// Responsibility:   Implements contacts-controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type AddressBook,
  type ContactCard,
  type ContactInput,
  type ContactsApi,
  type DirectoryEntry,
  JmapNetworkError,
  type PrincipalsApi,
} from '@nexus-mail/jmap-client';
import {
  changesBetween,
  contactsFromCsv,
  contactsToCsv,
  displayName,
  type DuplicateGroup,
  findDuplicates,
  mergeCards,
  parseVCards,
  serializeVCards,
} from '@nexus-mail/domain';
import type { CollectionReplica } from '@nexus-mail/sync';
import { Observable } from './observable.js';

export interface ContactsState {
  books: AddressBook[];
  cards: ContactCard[];
  /** People of the organization, kept for completing addresses without a connection. */
  directory: DirectoryEntry[];
  loaded: boolean;
  online: boolean;
  pending: number;
  failed: boolean;
}

export interface ContactsDependencies {
  api: Pick<ContactsApi, 'createAddressBook' | 'renameAddressBook' | 'removeAddressBook'>;
  principals: Pick<PrincipalsApi, 'directory'> | null;
  books: CollectionReplica<AddressBook>;
  cards: CollectionReplica<ContactCard>;
  people: CollectionReplica<DirectoryEntry>;
  newUid?: () => string;
}

/** A person a message can be addressed to: from the person's own contacts or from the organization. */
export interface Suggestion {
  name: string;
  email: string;
  source: 'contact' | 'directory';
}

const byName = (a: ContactCard, b: ContactCard) => displayName(a).localeCompare(displayName(b));

export class ContactsController extends Observable<ContactsState> {
  private readonly newUid: () => string;

  constructor(private readonly deps: ContactsDependencies) {
    super({ books: [], cards: [], directory: [], loaded: false, online: true, pending: 0, failed: false });
    this.newUid = deps.newUid ?? (() => crypto.randomUUID());
  }

  private async reload(): Promise<void> {
    const [books, cards, directory, pending] = await Promise.all([
      this.deps.books.list(),
      this.deps.cards.list(),
      this.deps.people.list(),
      this.deps.cards.pendingCount(),
    ]);
    this.set({
      books: books.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
      cards: cards.sort(byName),
      directory,
      pending,
      loaded: true,
    });
  }

  async start(): Promise<void> {
    await this.reload();
    await this.sync();
  }

  async sync(): Promise<void> {
    if (!this.snapshot().online) {
      await this.reload();
      return;
    }
    try {
      await this.deps.cards.flush();
      await this.deps.books.sync();
      await this.deps.cards.sync();
      if (this.deps.principals) await this.deps.people.sync().catch(() => undefined);
      this.set({ failed: false });
    } catch (error) {
      if (error instanceof JmapNetworkError) this.set({ online: false });
      else this.set({ failed: true });
    }
    await this.reload();
  }

  async setOnline(online: boolean): Promise<void> {
    this.set({ online });
    if (online) await this.sync();
  }

  private async afterChange(): Promise<void> {
    await this.reload();
    if (this.snapshot().online) await this.sync();
  }

  defaultBook(): AddressBook | undefined {
    const { books } = this.snapshot();
    return books.find((book) => book.isDefault) ?? books[0];
  }

  async saveCard(input: ContactInput, existing?: ContactCard): Promise<void> {
    if (existing) await this.deps.cards.update(existing.id, changesBetween(existing, input));
    else await this.deps.cards.create({ uid: this.newUid(), ...input });
    await this.afterChange();
  }

  async removeCard(id: string): Promise<void> {
    await this.deps.cards.remove(id);
    await this.afterChange();
  }

  async setPhoto(card: ContactCard, uri: string | null): Promise<void> {
    await this.saveCard({ ...card, media: uri ? { photo1: { kind: 'photo', uri } } : null }, card);
  }

  /** Adds cards from a vCard or CSV file to an address book; returns how many were added. */
  async importFile(text: string, kind: 'vcard' | 'csv', bookId: string): Promise<number> {
    const cards = kind === 'vcard' ? parseVCards(text) : contactsFromCsv(text);
    for (const card of cards)
      await this.deps.cards.create({ uid: this.newUid(), ...card, addressBookIds: { [bookId]: true } });
    await this.afterChange();
    return cards.length;
  }

  exportFile(kind: 'vcard' | 'csv', ids: readonly string[]): string {
    const chosen = this.snapshot().cards.filter((card) => ids.length === 0 || ids.includes(card.id));
    return kind === 'vcard' ? serializeVCards(chosen) : contactsToCsv(chosen);
  }

  duplicates(): DuplicateGroup[] {
    return findDuplicates(this.snapshot().cards);
  }

  /** Keeps the chosen card completed with the others and removes the others. */
  async merge(primaryId: string, otherIds: readonly string[]): Promise<void> {
    const { cards } = this.snapshot();
    const primary = cards.find((card) => card.id === primaryId);
    if (!primary) return;
    const others = otherIds.flatMap((id) => cards.find((card) => card.id === id) ?? []);
    await this.deps.cards.update(primary.id, changesBetween(primary, mergeCards(primary, others)));
    for (const other of others) await this.deps.cards.remove(other.id);
    await this.afterChange();
  }

  groups(): ContactCard[] {
    return this.snapshot().cards.filter((card) => card.kind === 'group');
  }

  async saveGroup(name: string, memberUids: readonly string[], existing?: ContactCard): Promise<void> {
    const book = this.defaultBook();
    if (!book && !existing) return;
    const input: ContactInput = {
      ...(existing ? { ...existing } : { addressBookIds: { [book?.id ?? '']: true } }),
      kind: 'group',
      name: { full: name },
      members: Object.fromEntries(memberUids.map((uid) => [uid, true as const])),
    };
    await this.saveCard(input, existing);
  }

  async createBook(name: string): Promise<void> {
    await this.deps.api.createAddressBook(name);
    await this.sync();
  }

  async renameBook(id: string, name: string): Promise<void> {
    await this.deps.api.renameAddressBook(id, name);
    await this.sync();
  }

  async removeBook(id: string): Promise<void> {
    await this.deps.api.removeAddressBook(id);
    await this.sync();
  }

  /** Contacts and people of the organization matching the text; offline, the copies held here. */
  async suggest(text: string, limit = 8): Promise<Suggestion[]> {
    const needle = text.trim().toLowerCase();
    if (!needle) return [];
    const { cards, directory, online } = this.snapshot();
    const own: Suggestion[] = cards
      .filter((card) => card.kind !== 'group')
      .flatMap((card) =>
        Object.values(card.emails ?? {}).map((entry) => ({
          name: displayName(card),
          email: entry.address,
          source: 'contact' as const,
        })),
      )
      .filter((entry) => `${entry.name} ${entry.email}`.toLowerCase().includes(needle));
    let people: DirectoryEntry[] = directory.filter((entry) =>
      `${entry.name} ${entry.email}`.toLowerCase().includes(needle),
    );
    if (online && this.deps.principals)
      people = await this.deps.principals.directory(text, limit).catch(() => people);
    const known = new Set(own.map((entry) => entry.email.toLowerCase()));
    const fromDirectory = people
      .filter((entry) => !known.has(entry.email.toLowerCase()))
      .map((entry) => ({ name: entry.name, email: entry.email, source: 'directory' as const }));
    return [...own, ...fromDirectory].slice(0, limit);
  }

  /** The whole organization's list for browsing, from the server when it can be reached. */
  async browseDirectory(text: string): Promise<DirectoryEntry[]> {
    const needle = text.trim().toLowerCase();
    const local = this.snapshot().directory.filter((entry) =>
      `${entry.name} ${entry.email}`.toLowerCase().includes(needle),
    );
    if (!this.snapshot().online || !this.deps.principals) return local;
    return this.deps.principals.directory(text, 200).catch(() => local);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
