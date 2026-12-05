// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/module-pages-edges.test.tsx
// Responsibility:   Implements module-pages-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { AddressBook, Calendar, CalendarEvent, ContactCard } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarController, ContactsController } from '@nexus-mail/client-core';
import { DEFAULT_ROUTE, type Route } from '../client/route';
import { MemoryBackend, replicaOf } from '../client/test-support/replicas';
import { messages } from '../i18n/messages';
import { ContactsPage } from './contacts/contacts-page';
import { TasksPage } from './tasks/tasks-page';

const t = messages('pl');
const ZONE = 'Europe/Warsaw';

afterEach(cleanup);

async function tasksPage(options: { start?: boolean; failLoad?: boolean } = {}) {
  const list: Calendar = { id: 'c1', name: 'Zadania', isDefault: true, isSubscribed: true, sortOrder: 0 };
  const events = new MemoryBackend<CalendarEvent>([]);
  if (options.failLoad) events.failure = new Error('offline');
  const controller = new CalendarController({
    api: {
      respond: vi.fn(),
      createCalendar: vi.fn(),
      updateCalendar: vi.fn(),
      removeCalendar: vi.fn(),
      shareCalendar: vi.fn(),
      byUid: vi.fn(),
    },
    calendars: replicaOf('Calendar', new MemoryBackend<Calendar>([list])),
    events: replicaOf('CalendarEvent', events),
    readFeed: () => Promise.resolve(''),
    readFeedCache: () => Promise.resolve([]),
    writeFeedCache: () => Promise.resolve(),
    hiddenFeeds: { read: () => [], write: () => undefined },
  });
  if (options.start !== false) await controller.start([]).catch(() => undefined);
  const route: Route = { ...DEFAULT_ROUTE, module: 'tasks', taskView: 'all' };
  render(
    <TasksPage
      t={t}
      locale="pl-PL"
      zone={ZONE}
      controller={controller}
      route={route}
      navigate={vi.fn()}
      taskLists={[]}
      defaultReminder={null}
      setTaskLists={() => Promise.resolve()}
      onToast={vi.fn()}
    />,
  );
  return { events };
}

describe('TasksPage before and after loading', () => {
  it('shows a placeholder until the tasks are loaded', async () => {
    await tasksPage({ start: false });
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
  });

  it('says that the tasks could not be loaded and tries again on request', async () => {
    const { events } = await tasksPage({ failLoad: true });
    expect(screen.getByText(t.moduleLoadFailed)).toBeTruthy();
    events.failure = null;
    const pulls = events.pulls;
    fireEvent.click(screen.getByRole('button', { name: t.retry }));
    await waitFor(() => {
      expect(events.pulls).toBeGreaterThan(pulls);
    });
  });
});

const personal: AddressBook = {
  id: 'b1',
  name: 'Osobista',
  isDefault: true,
  isSubscribed: true,
  sortOrder: 0,
};
const firm: AddressBook = { id: 'b2', name: 'Firmowa', isDefault: false, isSubscribed: true, sortOrder: 1 };
const anna: ContactCard = {
  id: 'k1',
  uid: 'u1',
  addressBookIds: { b1: true },
  name: { full: 'Anna Nowak' },
  emails: { e: { address: 'anna@example.com' } },
};
const jan: ContactCard = {
  id: 'k2',
  uid: 'u2',
  addressBookIds: { b2: true },
  name: { full: 'Jan Firmowy' },
  organizations: { o: {} },
};
const empty: ContactCard = {
  id: 'k3',
  uid: 'u3',
  addressBookIds: { b1: true },
  kind: 'group',
  name: { full: 'Pusta grupa' },
};

async function contactsPage(options: { start?: boolean; failLoad?: boolean } = {}) {
  const cards = new MemoryBackend<ContactCard>([anna, jan, empty]);
  if (options.failLoad) cards.failure = new Error('offline');
  const controller = new ContactsController({
    api: { createAddressBook: vi.fn(), renameAddressBook: vi.fn(), removeAddressBook: vi.fn() },
    principals: null,
    books: replicaOf('AddressBook', new MemoryBackend<AddressBook>([personal, firm])),
    cards: replicaOf('ContactCard', cards),
    people: replicaOf('Directory', new MemoryBackend<never>([])),
    newUid: () => 'uid-new',
  });
  if (options.start !== false) await controller.start().catch(() => undefined);
  const importFile = vi.spyOn(controller, 'importFile').mockResolvedValue(2);
  const onToast = vi.fn();
  render(
    <ContactsPage
      t={t}
      controller={controller}
      route={{ ...DEFAULT_ROUTE, module: 'contacts' }}
      navigate={vi.fn()}
      narrow={false}
      onCompose={vi.fn()}
      onToast={onToast}
    />,
  );
  return { cards, importFile, onToast };
}

describe('ContactsPage before and after loading', () => {
  it('shows a placeholder until the contacts are loaded', async () => {
    await contactsPage({ start: false });
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
  });

  it('says that the contacts could not be loaded and tries again on request', async () => {
    const { cards } = await contactsPage({ failLoad: true });
    expect(screen.getByText(t.moduleLoadFailed)).toBeTruthy();
    cards.failure = null;
    const pulls = cards.pulls;
    fireEvent.click(screen.getByRole('button', { name: t.retry }));
    await waitFor(() => {
      expect(cards.pulls).toBeGreaterThan(pulls);
    });
  });
});

describe('ContactsPage sources and import', () => {
  it('lists only the contacts of the chosen address book', async () => {
    await contactsPage();
    expect(screen.getByText('Anna Nowak')).toBeTruthy();
    expect(screen.getByText('Jan Firmowy')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.contactSource), { target: { value: 'book:b1' } });
    expect(screen.getByText('Anna Nowak')).toBeTruthy();
    expect(screen.queryByText('Jan Firmowy')).toBeNull();
  });

  it('lists nobody for a group without members and finds a contact by an organization without a name', async () => {
    await contactsPage();
    fireEvent.change(screen.getByLabelText(t.contactSource), { target: { value: `group:${empty.id}` } });
    expect(screen.queryByText('Anna Nowak')).toBeNull();
    expect(screen.queryByText('Jan Firmowy')).toBeNull();
    fireEvent.change(screen.getByLabelText(t.contactSource), { target: { value: 'all' } });
    fireEvent.change(screen.getAllByLabelText(t.search)[0] as HTMLElement, { target: { value: 'jan' } });
    expect(screen.getByText('Jan Firmowy')).toBeTruthy();
  });

  it('opens the file chooser from the import button', async () => {
    await contactsPage();
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: t.contactImport }));
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });

  it('imports a card file or a table by the name of the file and reports how many came in', async () => {
    const { importFile, onToast } = await contactsPage();
    const chooser = screen.getByLabelText(t.contactImport, { selector: 'input' });
    const pick = (name: string, content: string) =>
      fireEvent.change(chooser, {
        target: {
          files: [Object.assign(new File([content], name), { text: () => Promise.resolve(content) })],
        },
      });
    pick('kontakty.csv', 'a,b');
    pick('kontakty.vcf', 'BEGIN:VCARD');
    await waitFor(() => {
      expect(importFile).toHaveBeenCalledTimes(2);
    });
    expect(importFile.mock.calls.map((call) => call[1])).toEqual(['csv', 'vcard']);
    expect(onToast).toHaveBeenCalledWith(t.contactImported.replace('{count}', '2'));
  });

  it('does nothing when no file was chosen and reports a file that cannot be read', async () => {
    const { importFile, onToast } = await contactsPage();
    const chooser = screen.getByLabelText(t.contactImport, { selector: 'input' });
    fireEvent.change(chooser, { target: { files: [] } });
    expect(importFile).not.toHaveBeenCalled();
    const broken = { name: 'x.vcf', text: () => Promise.reject(new Error('unreadable')) } as unknown as File;
    fireEvent.change(chooser, { target: { files: [broken] } });
    await waitFor(() => {
      expect(onToast).toHaveBeenCalledWith(t.contactImportFailed);
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
