// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/account-parts.test.ts
// Responsibility:   Implements account-parts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeEach, describe, expect, it, vi } from 'vitest';

type TokenSource = (forceRefresh: boolean) => Promise<string>;

const mocks = vi.hoisted(() => ({
  calendarOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  contactsOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  notesOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  settingsOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  mailOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  accounts: vi.fn<() => Promise<unknown[]>>(),
  clients: [] as {
    options: { fetch?: typeof fetch; sameOrigin?: boolean; authorization?: { source: TokenSource } };
  }[],
}));

vi.mock('@nexus-mail/jmap-client', async (original) => ({
  ...(await original<typeof import('@nexus-mail/jmap-client')>()),
  bearer: (source: TokenSource) => ({ source }),
  JmapClient: class {
    options: { fetch?: typeof fetch; sameOrigin?: boolean; authorization?: { source: TokenSource } };
    constructor(options: {
      fetch?: typeof fetch;
      sameOrigin?: boolean;
      authorization?: { source: TokenSource };
    }) {
      this.options = options;
      mocks.clients.push(this);
    }
    accounts = mocks.accounts;
  },
  MailApi: class {
    static open = mocks.mailOpen;
    constructor(
      readonly client: unknown,
      readonly accountId: string,
    ) {}
  },
  CalendarApi: { open: mocks.calendarOpen },
  ContactsApi: { open: mocks.contactsOpen },
  NotesApi: { open: mocks.notesOpen },
  SettingsApi: { open: mocks.settingsOpen },
  SharingApi: class {
    constructor(
      readonly client: unknown,
      readonly accountId: string,
    ) {}
  },
}));

const { MailAccount } = await import('./account.js');
const { SignedOutError } = await import('./errors.js');

const SESSION = 'https://mail.example.pl/jmap/session';

beforeEach(() => {
  mocks.clients.length = 0;
  for (const mock of [
    mocks.calendarOpen,
    mocks.contactsOpen,
    mocks.notesOpen,
    mocks.settingsOpen,
    mocks.mailOpen,
    mocks.accounts,
  ])
    mock.mockReset();
  mocks.calendarOpen.mockResolvedValue({ name: 'calendar' });
  mocks.contactsOpen.mockResolvedValue({ name: 'contacts' });
  mocks.notesOpen.mockResolvedValue({ name: 'notes' });
  mocks.settingsOpen.mockResolvedValue({ name: 'settings' });
  mocks.mailOpen.mockResolvedValue({ accountId: 'acc' });
});

describe('account of the person', () => {
  it('signs in with the token of the person, and fails with the sign-out error when there is none', async () => {
    const token = vi.fn((_force?: boolean) => Promise.resolve<string | null>('t1'));
    const account = await MailAccount.open(SESSION, token);
    expect(account.mail.accountId).toBe('acc');
    expect(account.offline).toBe(false);
    const source = mocks.clients[0]!.options.authorization!.source;
    await expect(source(false)).resolves.toBe('t1');
    await source(true);
    expect(token).toHaveBeenLastCalledWith(true);
    token.mockResolvedValueOnce(null);
    await expect(source(false)).rejects.toBeInstanceOf(SignedOutError);
  });

  it('passes the fetch of the platform on to the client', async () => {
    const fetchMock = vi.fn() as unknown as typeof fetch;
    await MailAccount.open(SESSION, () => Promise.resolve('t1'), fetchMock);
    expect(mocks.clients[0]!.options.fetch).toBe(fetchMock);
  });

  it('takes the session addresses on the reached listener of a development server only', async () => {
    await MailAccount.open(SESSION, () => Promise.resolve('t1'));
    await MailAccount.open('http://127.0.0.1:12080/.well-known/jmap', () => Promise.resolve('t1'));
    expect(mocks.clients.map((client) => client.options.sameOrigin)).toEqual([false, true]);
  });

  it('stands in for the account while the server cannot be reached', async () => {
    const account = MailAccount.offline(SESSION, 'acc');
    expect(account.offline).toBe(true);
    expect(account.mail.accountId).toBe('acc');
    await expect(mocks.clients[0]!.options.fetch!('https://x.pl')).rejects.toThrow('no connection');
  });

  it('lists the mailboxes of the session', async () => {
    const account = MailAccount.offline(SESSION, 'acc');
    mocks.accounts.mockResolvedValue([{ id: 'acc' }]);
    await expect(account.accessibleMailboxes()).resolves.toEqual([{ id: 'acc' }]);
  });

  it('shows another mailbox of the same session, or itself for its own', () => {
    const account = MailAccount.offline(SESSION, 'acc');
    expect(account.forMailbox('acc')).toBe(account);
    const shared = account.forMailbox('shared');
    expect(shared).not.toBe(account);
    expect(shared.mail.accountId).toBe('shared');
    expect(shared.offline).toBe(true);
  });

  it('opens each part of the account once and gives the same one afterwards', async () => {
    const account = MailAccount.offline(SESSION, 'acc');
    await expect(account.calendar()).resolves.toEqual({ name: 'calendar' });
    await account.calendar();
    await expect(account.contacts()).resolves.toEqual({ name: 'contacts' });
    await account.contacts();
    await expect(account.notes()).resolves.toEqual({ name: 'notes' });
    await account.notes();
    await expect(account.settings()).resolves.toEqual({ name: 'settings' });
    await account.settings();
    for (const mock of [mocks.calendarOpen, mocks.contactsOpen, mocks.notesOpen, mocks.settingsOpen])
      expect(mock).toHaveBeenCalledTimes(1);
  });

  it('gives the delegation of the mailbox', () => {
    const account = MailAccount.offline(SESSION, 'acc');
    expect(account.sharing()).toMatchObject({ accountId: 'acc' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
