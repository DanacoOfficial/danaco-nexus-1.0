// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/collab/contacts-controller.test.ts
// Responsibility:   Implements contacts-controller.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { AddressBook, ContactCard, DirectoryEntry } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { ContactsController } from './contacts-controller.js';
import { MemoryBackend, replicaOf } from './test-support/replicas.js';

const book: AddressBook = { id: 'b1', name: 'Osobista', isDefault: true, isSubscribed: true, sortOrder: 0 };
const anna: ContactCard = {
  id: 'k1',
  uid: 'u1',
  addressBookIds: { b1: true },
  name: { full: 'Anna Nowak' },
  emails: { e: { address: 'anna@example.com' } },
  phones: { p: { number: '+48 600 100 200' } },
};
const annaAgain: ContactCard = {
  id: 'k2',
  uid: 'u2',
  addressBookIds: { b1: true },
  name: { full: 'Nowak Anna' },
  notes: { m: { note: 'Z targów' } },
};
const jan: ContactCard = {
  id: 'k3',
  uid: 'u3',
  addressBookIds: { b1: true },
  name: { full: 'Jan Kowalski' },
  emails: { e: { address: 'jan@example.com' } },
};
const directory: DirectoryEntry[] = [
  { id: 'p1', type: 'individual', name: 'Ola Dyrektor', email: 'ola@firma.example' },
  { id: 'p2', type: 'individual', name: 'Anna Nowak', email: 'anna@example.com' },
];

function setup(options: { principals?: boolean } = {}) {
  const books = new MemoryBackend<AddressBook>([book]);
  const cards = new MemoryBackend<ContactCard>([anna, annaAgain, jan]);
  const people = new MemoryBackend<DirectoryEntry>(directory);
  const api = {
    createAddressBook: vi.fn(() => Promise.resolve('b2')),
    renameAddressBook: vi.fn(() => Promise.resolve()),
    removeAddressBook: vi.fn(() => Promise.resolve()),
  };
  const principals = {
    directory: vi.fn((text: string) =>
      Promise.resolve(directory.filter((entry) => entry.name.toLowerCase().includes(text.toLowerCase()))),
    ),
  };
  let counter = 0;
  const controller = new ContactsController({
    api,
    principals: options.principals === false ? null : principals,
    books: replicaOf('AddressBook', books),
    cards: replicaOf('ContactCard', cards),
    people: replicaOf('Directory', people),
    newUid: () => `uid-${String((counter += 1))}`,
  });
  return { controller, cards, api, principals };
}

describe('loading', () => {
  it('lists cards by name with the address books and the directory', async () => {
    const { controller } = setup();
    await controller.start();
    const state = controller.snapshot();
    expect(state.cards.map((card) => card.id)).toEqual(['k1', 'k3', 'k2']);
    expect(state.books).toHaveLength(1);
    expect(state.directory).toHaveLength(2);
    expect(controller.defaultBook()?.id).toBe('b1');
  });

  it('works without a directory and notes lost connection or failure', async () => {
    const { controller, cards } = setup({ principals: false });
    await controller.start();
    expect(controller.snapshot().directory).toEqual([]);
    cards.online = false;
    await controller.sync();
    expect(controller.snapshot().online).toBe(false);
    await controller.setOnline(false);
    await controller.sync();
    cards.online = true;
    cards.failure = new Error('serwer');
    await controller.setOnline(true);
    expect(controller.snapshot().failed).toBe(true);
  });
});

describe('cards', () => {
  it('creates a card with an identifier of its own and changes it by difference', async () => {
    const { controller, cards } = setup();
    await controller.start();
    await controller.saveCard({ addressBookIds: { b1: true }, name: { full: 'Ewa Wójcik' } });
    const created = [...cards.objects.values()].find((card) => card.name?.full === 'Ewa Wójcik');
    expect(created?.uid).toBe('uid-1');
    await controller.saveCard({ ...jan, name: { full: 'Jan K.' } }, jan);
    expect(cards.pushes.at(-1)?.update[0]?.patch).toEqual({ name: { full: 'Jan K.' } });
    await controller.removeCard('k3');
    expect(cards.objects.has('k3')).toBe(false);
  });

  it('sets and removes a photo', async () => {
    const { controller, cards } = setup();
    await controller.start();
    await controller.setPhoto(jan, 'data:image/jpeg;base64,AA==');
    expect(cards.objects.get('k3')?.media).toEqual({
      photo1: { kind: 'photo', uri: 'data:image/jpeg;base64,AA==' },
    });
    const withPhoto = controller.snapshot().cards.find((card) => card.id === 'k3');
    await controller.setPhoto(withPhoto ?? jan, null);
    expect(cards.objects.get('k3')?.media).toBeUndefined();
  });

  it('imports vCard and CSV files into a book and exports them again', async () => {
    const { controller, cards } = setup();
    await controller.start();
    const count = await controller.importFile(
      'BEGIN:VCARD\r\nFN:Z pliku\r\nEMAIL:plik@example.com\r\nEND:VCARD\r\n',
      'vcard',
      'b1',
    );
    expect(count).toBe(1);
    expect(await controller.importFile('Name,Email\r\nZ csv,csv@example.com\r\n', 'csv', 'b1')).toBe(1);
    expect([...cards.objects.values()].filter((card) => card.addressBookIds['b1']).length).toBe(5);
    expect(controller.exportFile('vcard', [])).toContain('FN:Z pliku');
    expect(controller.exportFile('csv', ['k3'])).toContain('Jan Kowalski');
    expect(controller.exportFile('csv', ['k3'])).not.toContain('Anna');
  });
});

describe('duplicates and groups', () => {
  it('finds duplicates and merges them into the chosen card', async () => {
    const { controller, cards } = setup();
    await controller.start();
    const groups = controller.duplicates();
    expect(groups).toHaveLength(1);
    expect(groups[0]?.ids.sort()).toEqual(['k1', 'k2']);
    await controller.merge('k1', ['k2']);
    expect(cards.objects.has('k2')).toBe(false);
    expect(Object.values(cards.objects.get('k1')?.notes ?? {})[0]?.note).toBe('Z targów');
    await controller.merge('nie ma', ['k3']);
    expect(cards.objects.has('k3')).toBe(true);
  });

  it('creates, edits and lists groups', async () => {
    const { controller, cards } = setup();
    await controller.start();
    await controller.saveGroup('Zespół', ['u1', 'u3']);
    const group = [...cards.objects.values()].find((card) => card.kind === 'group');
    expect(group?.members).toEqual({ u1: true, u3: true });
    expect(controller.groups()).toHaveLength(1);
    await controller.saveGroup('Zespół 2', ['u1'], controller.groups()[0]);
    expect(cards.objects.get(group?.id ?? '')?.members).toEqual({ u1: true });
  });

  it('cannot create a group when there is no address book', async () => {
    const { controller } = setup();
    await expect(controller.saveGroup('Pusta', [])).resolves.toBeUndefined();
  });
});

describe('address books', () => {
  it('manages books on the server', async () => {
    const { controller, api } = setup();
    await controller.start();
    await controller.createBook('Klienci');
    await controller.renameBook('b1', 'Firma');
    await controller.removeBook('b1');
    expect(api.createAddressBook).toHaveBeenCalledWith('Klienci');
    expect(api.renameAddressBook).toHaveBeenCalledWith('b1', 'Firma');
    expect(api.removeAddressBook).toHaveBeenCalledWith('b1');
  });
});

describe('suggestions', () => {
  it('offers contacts first and then people of the organization not already known', async () => {
    const { controller } = setup();
    await controller.start();
    const found = await controller.suggest('anna');
    expect(found).toEqual([{ name: 'Anna Nowak', email: 'anna@example.com', source: 'contact' }]);
    const more = await controller.suggest('o');
    expect(more.map((entry) => entry.email)).toContain('ola@firma.example');
    expect(await controller.suggest('  ')).toEqual([]);
  });

  it('uses the copy of the directory offline and when the server fails', async () => {
    const { controller, principals } = setup();
    await controller.start();
    await controller.setOnline(false);
    expect((await controller.suggest('ola')).map((entry) => entry.source)).toEqual(['directory']);
    expect((await controller.browseDirectory('ola')).map((entry) => entry.id)).toEqual(['p1']);
    await controller.setOnline(true);
    principals.directory.mockRejectedValueOnce(new Error('x'));
    expect((await controller.suggest('ola')).map((entry) => entry.email)).toEqual(['ola@firma.example']);
    principals.directory.mockRejectedValueOnce(new Error('x'));
    expect((await controller.browseDirectory('ola')).map((entry) => entry.id)).toEqual(['p1']);
  });

  it('browses the directory on the server and falls back to the copy without a directory service', async () => {
    const { controller } = setup();
    await controller.start();
    expect((await controller.browseDirectory('')).length).toBe(2);
    const bare = setup({ principals: false });
    await bare.controller.start();
    expect(await bare.controller.browseDirectory('')).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
