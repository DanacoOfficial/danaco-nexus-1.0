// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/contacts/contacts.test.tsx
// Responsibility:   Implements contacts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { AddressBook, ContactCard, DirectoryEntry } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContactsController } from '@nexus-mail/client-core';
import { DEFAULT_ROUTE, type Route } from '../../client/route';
import { MemoryBackend, replicaOf } from '../../client/test-support/replicas';
import { messages } from '../../i18n/messages';
import { ContactAvatar } from './contact-avatar';
import { ContactEditor } from './contact-editor';
import { ContactsPage } from './contacts-page';
import { DuplicatesDialog } from './duplicates-dialog';
import { GroupDialog } from './group-dialog';

const t = messages('pl');
const book: AddressBook = { id: 'b1', name: 'Osobista', isDefault: true, isSubscribed: true, sortOrder: 0 };
const anna: ContactCard = {
  id: 'k1',
  uid: 'u1',
  addressBookIds: { b1: true },
  name: { full: 'Anna Nowak' },
  emails: { e: { address: 'anna@example.com' } },
  phones: { p: { number: '+48 600 100 200' } },
  organizations: { o: { name: 'Firma' } },
  titles: { t: { name: 'Dyrektor' } },
  addresses: { a: { components: [{ kind: 'locality', value: 'Gdańsk' }] } },
  onlineServices: { u: { uri: 'https://anna.example' } },
  anniversaries: { b: { kind: 'birth', date: { month: 5, day: 6 } } },
  notes: { m: { note: 'Z targów' } },
};
const zofia: ContactCard = {
  id: 'k2',
  uid: 'u2',
  addressBookIds: { b1: true },
  name: { full: 'Zofia Żak' },
  emails: { e: { address: 'zofia@example.com' } },
};
const duplicate: ContactCard = {
  id: 'k3',
  uid: 'u3',
  addressBookIds: { b1: true },
  name: { full: 'Nowak Anna' },
};
const team: ContactCard = {
  id: 'k4',
  uid: 'u4',
  addressBookIds: { b1: true },
  kind: 'group',
  name: { full: 'Zespół' },
  members: { u2: true },
};
const directory: DirectoryEntry[] = [
  { id: 'p1', type: 'individual', name: 'Ola Dyrektor', email: 'ola@firma.example' },
];

afterEach(cleanup);

describe('ContactAvatar', () => {
  it('shows a safe photo, and initials otherwise', () => {
    const { container } = render(
      <ContactAvatar
        card={{
          name: { full: 'Zofia Żak' },
          media: { p: { kind: 'photo', uri: 'data:image/jpeg;base64,AA==' } },
        }}
      />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe('data:image/jpeg;base64,AA==');
    cleanup();
    const unsafe = render(
      <ContactAvatar
        card={{ name: { full: 'Zofia Żak' }, media: { p: { kind: 'photo', uri: 'javascript:alert(1)' } } }}
      />,
    );
    expect(unsafe.container.querySelector('img')).toBeNull();
    expect(unsafe.container.textContent).toBe('ZŻ');
  });
});

describe('ContactEditor', () => {
  function mount(card: ContactCard | null, extra: Record<string, unknown> = {}) {
    const onSave = vi.fn<(input: unknown, existing: unknown) => Promise<void>>(() => Promise.resolve());
    const onClose = vi.fn();
    render(
      <ContactEditor
        t={t}
        card={card}
        books={[book]}
        defaultBookId="b1"
        onSave={onSave as never}
        onClose={onClose}
        {...extra}
      />,
    );
    return { onSave, onClose };
  }

  it('refuses an empty card and a wrong address', () => {
    const { onSave } = mount(null);
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(screen.getByRole('alert').textContent).toBe(t.contactEmpty);
    fireEvent.change(screen.getByLabelText(t.contactGiven), { target: { value: 'Jan' } });
    fireEvent.change(screen.getAllByLabelText(t.contactEmail)[0] as HTMLElement, {
      target: { value: 'zle' },
    });
    fireEvent.submit(screen.getByRole('button', { name: t.save }).closest('form') as HTMLFormElement);
    expect(screen.getByRole('alert').textContent).toBe(t.contactInvalid);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves a new card with several addresses and phones of their own kind', async () => {
    const { onSave, onClose } = mount(null);
    fireEvent.change(screen.getByLabelText(t.contactGiven), { target: { value: 'Jan' } });
    fireEvent.change(screen.getByLabelText(t.contactSurname), { target: { value: 'Kowalski' } });
    fireEvent.change(screen.getAllByLabelText(t.contactEmail)[0] as HTMLElement, {
      target: { value: 'jan@firma.example' },
    });
    fireEvent.change(screen.getAllByLabelText(t.contactContext)[0] as HTMLElement, {
      target: { value: 'work' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: t.contactAddField })[0] as HTMLElement);
    fireEvent.change(screen.getAllByLabelText(t.contactEmail)[1] as HTMLElement, {
      target: { value: 'jan@dom.example' },
    });
    fireEvent.change(screen.getAllByLabelText(t.contactPhone)[0] as HTMLElement, {
      target: { value: '600100200' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      addressBookIds: { b1: true },
      name: { full: 'Jan Kowalski' },
      emails: {
        e1: { address: 'jan@firma.example', contexts: { work: true } },
        e2: { address: 'jan@dom.example' },
      },
      phones: { p1: { number: '600100200' } },
    });
    expect(onSave.mock.calls[0]?.[1]).toBeNull();
  });

  it('removes an extra row, and says when saving failed', async () => {
    const { onClose } = mount(anna, { onSave: vi.fn(() => Promise.reject(new Error('x'))) });
    fireEvent.click(screen.getAllByRole('button', { name: t.contactAddField })[0] as HTMLElement);
    expect(screen.getAllByLabelText(t.contactEmail)).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: t.remove })[0] as HTMLElement);
    expect(screen.getAllByLabelText(t.contactEmail)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('starts a new card from a person of the organization', () => {
    mount(null, { seed: { name: 'Ola van Dyrektor', email: 'ola@firma.example' } });
    expect((screen.getByLabelText(t.contactGiven) as HTMLInputElement).value).toBe('Ola');
    expect((screen.getByLabelText(t.contactSurname) as HTMLInputElement).value).toBe('van Dyrektor');
    expect((screen.getAllByLabelText(t.contactEmail)[0] as HTMLInputElement).value).toBe('ola@firma.example');
  });

  it('removes a photo and refuses one that is far too large', () => {
    mount({ ...anna, media: { p: { kind: 'photo', uri: 'data:image/jpeg;base64,AA==' } } });
    fireEvent.click(screen.getByRole('button', { name: t.contactPhotoRemove }));
    expect(screen.queryByRole('button', { name: t.contactPhotoRemove })).toBeNull();
    const big = new File([new Uint8Array(10)], 'duze.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 10_000_000 });
    fireEvent.change(screen.getByLabelText(t.contactPhoto, { selector: 'input' }), {
      target: { files: [big] },
    });
    expect(screen.getByRole('alert').textContent).toBe(t.contactPhotoTooLarge);
  });
});

describe('DuplicatesDialog and GroupDialog', () => {
  it('merges the chosen card with the others of its group', async () => {
    const onMerge = vi.fn(() => Promise.resolve());
    render(
      <DuplicatesDialog
        t={t}
        groups={[{ ids: ['k1', 'k3'], reasons: ['name'] }]}
        cards={[anna, duplicate]}
        onMerge={onMerge}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(t.duplicateReason_name)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('radio')[1] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: t.duplicatesMerge }));
    await waitFor(() => {
      expect(onMerge).toHaveBeenCalledWith('k3', ['k1']);
    });
  });

  it('says there are no duplicates, and when merging failed', async () => {
    render(<DuplicatesDialog t={t} groups={[]} cards={[]} onMerge={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText(t.duplicatesNone)).toBeTruthy();
    cleanup();
    render(
      <DuplicatesDialog
        t={t}
        groups={[{ ids: ['k1', 'k3'], reasons: ['email', 'phone'] }]}
        cards={[anna, duplicate]}
        onMerge={() => Promise.reject(new Error('x'))}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: t.duplicatesMerge }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
  });

  it('names a group, picks its members and saves', async () => {
    const onSave = vi.fn(() => Promise.resolve());
    const onClose = vi.fn();
    render(
      <GroupDialog
        t={t}
        group={null}
        people={[anna, zofia]}
        onSave={onSave}
        onDelete={vi.fn()}
        onClose={onClose}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(screen.getByRole('alert').textContent).toBe(t.groupNameMissing);
    fireEvent.change(screen.getByLabelText(t.groupName), { target: { value: 'Znajomi' } });
    fireEvent.click(screen.getByLabelText('Zofia Żak'));
    fireEvent.click(screen.getByLabelText('Anna Nowak'));
    fireEvent.click(screen.getByLabelText('Anna Nowak'));
    fireEvent.change(screen.getByPlaceholderText(t.search), { target: { value: 'zof' } });
    expect(screen.queryByLabelText('Anna Nowak')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('Znajomi', ['u2']);
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it('edits and deletes an existing group, and says when it failed', async () => {
    const onDelete = vi.fn(() => Promise.resolve());
    const onClose = vi.fn();
    render(
      <GroupDialog
        t={t}
        group={team}
        people={[anna, zofia]}
        onSave={() => Promise.reject(new Error('x'))}
        onDelete={onDelete}
        onClose={onClose}
      />,
    );
    expect((screen.getByLabelText('Zofia Żak') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.saveFailed);
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith(team);
      expect(onClose).toHaveBeenCalled();
    });
  });
});

describe('ContactsPage', () => {
  async function setup(options: { item?: string | null; narrow?: boolean; principals?: boolean } = {}) {
    const cards = new MemoryBackend<ContactCard>([anna, zofia, duplicate, team]);
    const people = new MemoryBackend<DirectoryEntry>(directory);
    const controller = new ContactsController({
      api: { createAddressBook: vi.fn(), renameAddressBook: vi.fn(), removeAddressBook: vi.fn() },
      principals:
        options.principals === false
          ? null
          : {
              directory: vi.fn((text: string) =>
                Promise.resolve(
                  directory.filter((entry) => entry.name.toLowerCase().includes(text.toLowerCase())),
                ),
              ),
            },
      books: replicaOf('AddressBook', new MemoryBackend<AddressBook>([book])),
      cards: replicaOf('ContactCard', cards),
      people: replicaOf('Directory', people),
      newUid: () => 'uid-new',
    });
    await controller.start();
    const navigate = vi.fn();
    const onCompose = vi.fn();
    const onToast = vi.fn();
    const route: Route = { ...DEFAULT_ROUTE, module: 'contacts', item: options.item ?? null };
    render(
      <ContactsPage
        t={t}
        controller={controller}
        route={route}
        navigate={navigate}
        narrow={options.narrow ?? false}
        onCompose={onCompose}
        onToast={onToast}
      />,
    );
    return { controller, cards, navigate, onCompose, onToast };
  }

  it('lists contacts under the letters of their names, leaving groups to their own source', async () => {
    await setup();
    expect(screen.getByText('Anna Nowak')).toBeTruthy();
    expect(screen.queryByText('Zespół')).toBeNull();
    const headers = screen.getAllByText(/^[A-Z#]$/).map((node) => node.textContent);
    expect(headers).toEqual(['A', 'N', 'Z']);
  });

  it('searches by name, address and phone', async () => {
    await setup();
    const search = screen.getAllByLabelText(t.search)[0] as HTMLElement;
    fireEvent.change(search, { target: { value: 'zofia@' } });
    expect(screen.queryByText('Anna Nowak')).toBeNull();
    expect(screen.getByText('Zofia Żak')).toBeTruthy();
    fireEvent.change(search, { target: { value: '600 100' } });
    expect(screen.getByText('Anna Nowak')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'brak takiego' } });
    expect(screen.getByText(t.noContacts)).toBeTruthy();
  });

  it('opens a card through the route and shows its details with actions', async () => {
    const { navigate, onCompose } = await setup({ item: 'k1' });
    expect(screen.getByRole('heading', { name: 'Anna Nowak' })).toBeTruthy();
    expect(screen.getByText('Dyrektor, Firma')).toBeTruthy();
    expect(screen.getByRole('link', { name: '+48 600 100 200' }).getAttribute('href')).toBe(
      'tel:+48600100200',
    );
    expect(screen.getByRole('link', { name: 'https://anna.example' }).getAttribute('rel')).toContain(
      'noopener',
    );
    expect(screen.getByText('Gdańsk')).toBeTruthy();
    expect(screen.getByText('05-06')).toBeTruthy();
    expect(screen.getByText('Z targów')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'anna@example.com' }));
    expect(onCompose).toHaveBeenCalledWith('anna@example.com');
    fireEvent.click(screen.getByRole('button', { name: /Zofia Żak/ }));
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ item: 'k2' }));
  });

  it('edits a card and deletes it after a confirmation', async () => {
    const { cards, navigate } = await setup({ item: 'k2' });
    fireEvent.click(screen.getByRole('button', { name: t.edit }));
    fireEvent.change(screen.getByLabelText(t.contactOrganization), { target: { value: 'Nowa firma' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(Object.values(cards.objects.get('k2')?.organizations ?? {})[0]?.name).toBe('Nowa firma');
    });
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    fireEvent.click(screen.getByRole('button', { name: t.contactDeleteConfirm }));
    await waitFor(() => {
      expect(cards.objects.has('k2')).toBe(false);
    });
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ item: null }));
  });

  it('adds a contact into the default address book', async () => {
    const { cards } = await setup();
    fireEvent.click(screen.getByRole('button', { name: t.addContact }));
    fireEvent.change(screen.getByLabelText(t.contactGiven), { target: { value: 'Ewa' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(
        [...cards.objects.values()].some((card) => card.name?.full === 'Ewa' && card.uid === 'uid-new'),
      ).toBe(true);
    });
  });

  it('browses the directory of the organization, writes to a person and saves one as a contact', async () => {
    const { onCompose, cards } = await setup();
    fireEvent.change(screen.getByLabelText(t.contactSource), { target: { value: 'directory' } });
    expect(await screen.findByText('Ola Dyrektor')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.contactWrite }));
    expect(onCompose).toHaveBeenCalledWith('ola@firma.example');
    fireEvent.click(screen.getByRole('button', { name: t.contactSaveFromDirectory }));
    expect((screen.getByLabelText(t.contactGiven) as HTMLInputElement).value).toBe('Ola');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect([...cards.objects.values()].some((card) => card.name?.full === 'Ola Dyrektor')).toBe(true);
    });
  });

  it('says when the directory has nobody for the search', async () => {
    await setup();
    fireEvent.change(screen.getByLabelText(t.contactSource), { target: { value: 'directory' } });
    fireEvent.change(screen.getAllByLabelText(t.search)[0] as HTMLElement, { target: { value: 'nikt' } });
    expect(await screen.findByText(t.directoryEmpty)).toBeTruthy();
  });

  it('shows the members of a group, and edits the group', async () => {
    const { cards } = await setup();
    fireEvent.change(screen.getByLabelText(t.contactSource), { target: { value: 'group:k4' } });
    expect(screen.getByText('Zofia Żak')).toBeTruthy();
    expect(screen.queryByText('Anna Nowak')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.groupEdit }));
    fireEvent.change(screen.getByLabelText(t.groupName), { target: { value: 'Zespół 2' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.save }));
    await waitFor(() => {
      expect(cards.objects.get('k4')?.name?.full).toBe('Zespół 2');
    });
  });

  it('filters by address book and offers a new group', async () => {
    await setup();
    fireEvent.change(screen.getByLabelText(t.contactSource), { target: { value: 'book:b1' } });
    expect(screen.getByText('Anna Nowak')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.groupNew }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('finds duplicates and merges them', async () => {
    const { cards } = await setup();
    fireEvent.click(screen.getByRole('button', { name: t.duplicatesTitle }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t.duplicatesMerge }));
    await waitFor(() => {
      expect(cards.objects.size).toBeLessThan(4);
    });
  });

  it('imports a file into the default book, reporting the result, and exports', async () => {
    const { onToast } = await setup();
    const content = 'BEGIN:VCARD\r\nFN:Z pliku\r\nEND:VCARD\r\n';
    // jsdom's File has no `text()`, which every browser has; the file gets it here.
    const file = Object.assign(new File([content], 'kontakty.vcf'), { text: () => Promise.resolve(content) });
    fireEvent.change(screen.getByLabelText(t.contactImport, { selector: 'input' }), {
      target: { files: [file] },
    });
    await waitFor(() => {
      expect(onToast).toHaveBeenCalledWith(t.contactImported.replace('{count}', '1'));
    });
    const link = { href: '', download: '', click: vi.fn() };
    const create = vi
      .spyOn(document, 'createElement')
      .mockImplementation(((tag: string) =>
        tag === 'a' ? link : document.createElementNS('http://www.w3.org/1999/xhtml', tag)) as never);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    fireEvent.click(screen.getByRole('button', { name: t.contactExportVcard }));
    expect(link.download).toBe('contacts.vcf');
    fireEvent.click(screen.getByRole('button', { name: t.contactExportCsv }));
    expect(link.download).toBe('contacts.csv');
    create.mockRestore();
  });

  it('reports a failed import', async () => {
    const { onToast } = await setup();
    const file = new File(['x'], 'zly.csv');
    Object.defineProperty(file, 'text', { value: () => Promise.reject(new Error('nie do odczytu')) });
    fireEvent.change(screen.getByLabelText(t.contactImport, { selector: 'input' }), {
      target: { files: [file] },
    });
    await waitFor(() => {
      expect(onToast).toHaveBeenCalledWith(t.contactImportFailed);
    });
  });

  it('on a narrow screen shows either the list or the card, with a way back', async () => {
    const { navigate } = await setup({ narrow: true, item: 'k1' });
    expect(screen.getByLabelText(t.contacts, { selector: 'section' }).className).toContain('hidden');
    fireEvent.click(screen.getByRole('button', { name: t.back }));
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ item: null }));
  });

  it('asks to pick a contact when none is open', async () => {
    await setup();
    expect(screen.getByText(t.contactSelect)).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
