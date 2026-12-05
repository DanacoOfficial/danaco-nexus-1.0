// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/connection-session.test.ts
// Responsibility:   Implements connection-session.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import type { OutboxEntry } from '@nexus-mail/sync';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rememberSession } from './last-session';
import type { QueuedMessage } from './queued-message';

type Options = { types: string[]; onStateChange: (change: unknown) => void; onClose: () => void };

const mocks = vi.hoisted(() => ({
  clientOptions: null as unknown,
  accounts: vi.fn<() => Promise<unknown[]>>(),
  mailOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  mailBuilt: [] as { accountId: string }[],
  mailboxes: vi.fn<() => Promise<{ list: { id: string; role: string | null }[] }>>(),
  settingsOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  contactsOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  calendarOpen: vi.fn<(client: unknown) => Promise<unknown>>(),
  subscribe: vi.fn<(client: unknown, options: Options) => Promise<() => void>>(),
  storeOpen: vi.fn<(factory: unknown, accountId: string) => Promise<unknown>>(),
  store: { close: vi.fn() },
  createCollaboration: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  controller: {
    start: vi.fn(() => Promise.resolve()),
    setOutbox: vi.fn(),
    onStateChange: vi.fn(() => Promise.resolve()),
  },
  settingsLoad: vi.fn(),
  outboxList: vi.fn<() => Promise<unknown[]>>(),
}));

vi.mock('@nexus-mail/jmap-client', async (original) => ({
  ...(await original<typeof import('@nexus-mail/jmap-client')>()),
  JmapClient: class {
    constructor(options: unknown) {
      mocks.clientOptions = options;
    }
    accounts = mocks.accounts;
  },
  MailApi: class {
    static open = mocks.mailOpen;
    constructor(
      _client: unknown,
      readonly accountId: string,
    ) {
      mocks.mailBuilt.push(this);
    }
    mailboxes = mocks.mailboxes;
  },
  SettingsApi: { open: mocks.settingsOpen },
  ContactsApi: { open: mocks.contactsOpen },
  CalendarApi: { open: mocks.calendarOpen },
  NotesApi: class {},
  TemplatesApi: class {},
  SharingApi: class {},
  AppPasswordsApi: class {},
  WebPushApi: class {},
  subscribe: mocks.subscribe,
}));
vi.mock('@nexus-mail/sync', async (original) => ({
  ...(await original<typeof import('@nexus-mail/sync')>()),
  IndexedDbStore: { open: mocks.storeOpen, databaseName: (accountId: string) => `nexus-mail:${accountId}` },
  MemoryStore: class {},
  SyncEngine: class {},
  Outbox: class {
    list = mocks.outboxList;
  },
}));
vi.mock('./collaboration', () => ({ createCollaboration: mocks.createCollaboration }));
vi.mock('./mail-controller', () => ({
  MailController: class {
    constructor(..._args: unknown[]) {
      return mocks.controller;
    }
  },
}));
vi.mock('./settings-controller', () => ({
  SettingsController: class {
    load = mocks.settingsLoad;
    snapshot = () => ({ settings: { categories: [], conversations: false } });
  },
}));
vi.mock('./message-reader', () => ({ MessageReader: class {} }));
vi.mock('./uploads', () => ({ UploadQueue: class {}, browserLedger: () => ({}) }));

const { connect, outboxDelivery, personalSender, suggestAddresses } = await import('./connection');

const mailbox = (accountId: string) => ({ accountId });
const accountList = [
  { id: 'acc', name: 'jan@example.com', personal: true },
  { id: 'shared', name: 'biuro@example.com', personal: false },
];

let streams: Options[];
let stops: ReturnType<typeof vi.fn>[];

beforeEach(() => {
  localStorage.clear();
  mocks.mailBuilt.length = 0;
  streams = [];
  stops = [];
  for (const mock of [mocks.accounts, mocks.mailboxes, mocks.mailOpen, mocks.settingsOpen, mocks.contactsOpen, mocks.calendarOpen, mocks.subscribe, mocks.storeOpen, mocks.createCollaboration, mocks.outboxList, mocks.settingsLoad, mocks.store.close, mocks.controller.start, mocks.controller.setOutbox, mocks.controller.onStateChange])
    mock.mockReset();
  mocks.accounts.mockResolvedValue(accountList);
  mocks.mailboxes.mockResolvedValue({
    list: [
      { id: 'in', role: 'inbox' },
      { id: 'dr', role: 'drafts' },
      { id: 'se', role: 'sent' },
    ],
  });
  mocks.mailOpen.mockResolvedValue(mailbox('acc'));
  mocks.settingsOpen.mockResolvedValue({ name: 'settings' });
  mocks.contactsOpen.mockResolvedValue({ name: 'contacts' });
  mocks.calendarOpen.mockResolvedValue({ name: 'calendar' });
  mocks.storeOpen.mockResolvedValue(mocks.store);
  mocks.createCollaboration.mockResolvedValue({ planner: null, people: null, notes: {}, principals: null });
  mocks.outboxList.mockResolvedValue([]);
  mocks.controller.start.mockResolvedValue();
  mocks.controller.onStateChange.mockResolvedValue();
  mocks.subscribe.mockImplementation((_client, options) => {
    streams.push(options);
    const stop = vi.fn();
    stops.push(stop);
    return Promise.resolve(stop);
  });
  vi.stubGlobal('indexedDB', {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('connecting the browser', () => {
  it('opens the account of the session, its local copy and the collaboration copies, and starts the controller', async () => {
    const ready = await connect(undefined, vi.fn(), vi.fn());
    expect(mocks.clientOptions).toMatchObject({ sameOrigin: true, sameOriginPrefix: '/bff', headers: { 'x-requested-with': 'nexus' } });
    expect(ready.api.accountId).toBe('acc');
    expect(ready.mailAccounts).toEqual(accountList);
    expect(mocks.storeOpen).toHaveBeenCalledWith(indexedDB, 'acc');
    expect(mocks.createCollaboration).toHaveBeenCalled();
    expect(mocks.controller.start).toHaveBeenCalled();
    expect(mocks.controller.setOutbox).toHaveBeenCalledWith(0);
    expect(mocks.settingsLoad).toHaveBeenCalled();
    expect(ready.sharing).not.toBeNull();
    expect(ready.contacts).toEqual({ name: 'contacts' });
    expect(ready.calendar).toEqual({ name: 'calendar' });
    expect(ready.sender).toBeNull();
    expect(mocks.mailboxes).not.toHaveBeenCalled();
    expect(localStorage.getItem('nm-last-session')).toContain('"accountId":"acc"');
  });

  it('opens a shared mailbox without settings or delegation of its own, and goes on without the optional parts', async () => {
    mocks.settingsOpen.mockRejectedValue(new Error('x'));
    mocks.contactsOpen.mockRejectedValue(new Error('x'));
    mocks.calendarOpen.mockRejectedValue(new Error('x'));
    const ready = await connect('shared', vi.fn(), vi.fn());
    expect(mocks.mailOpen).not.toHaveBeenCalled();
    expect(mocks.mailBuilt.map((api) => api.accountId)).toContain('shared');
    expect(ready.sharing).toBeNull();
    expect(ready.sender?.api.accountId).toBe('acc');
    expect(ready.sender?.folders).toEqual({ drafts: 'dr', sent: 'se' });
    expect(mocks.settingsOpen).not.toHaveBeenCalled();
    expect(ready.contacts).toBeNull();
    expect(ready.calendar).toBeNull();
  });

  it('goes on without the settings of the server when they cannot be read', async () => {
    mocks.settingsOpen.mockRejectedValue(new Error('x'));
    await expect(connect(undefined, vi.fn(), vi.fn())).resolves.toBeDefined();
  });

  it('counts the messages waiting in the outbox', async () => {
    mocks.outboxList.mockResolvedValue([{}, {}, {}]);
    await connect(undefined, vi.fn(), vi.fn());
    expect(mocks.controller.setOutbox).toHaveBeenCalledWith(3);
  });

  it('opens the remembered account when the server cannot be reached', async () => {
    mocks.mailOpen.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    rememberSession({ accountId: 'acc', accounts: accountList }, localStorage);
    const ready = await connect(undefined, vi.fn(), vi.fn());
    expect(ready.api.accountId).toBe('acc');
    expect(ready.mailAccounts).toEqual(accountList);
  });

  it('opens the chosen account from the memory when the list of accounts cannot be read', async () => {
    mocks.accounts.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    rememberSession({ accountId: 'acc', accounts: accountList }, localStorage);
    const ready = await connect('shared', vi.fn(), vi.fn());
    expect(ready.api.accountId).toBe('shared');
    expect(ready.mailAccounts).toEqual(accountList);
  });

  it('fails when the server cannot be reached and nothing is remembered, or the failure is another one', async () => {
    mocks.mailOpen.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    await expect(connect(undefined, vi.fn(), vi.fn())).rejects.toBeInstanceOf(JmapNetworkError);
    mocks.mailOpen.mockRejectedValue(new Error('401'));
    rememberSession({ accountId: 'acc', accounts: accountList }, localStorage);
    await expect(connect(undefined, vi.fn(), vi.fn())).rejects.toThrow('401');
  });
});

describe('the account that writes while a shared mailbox is shown', () => {
  it('is the personal account with its Drafts and Sent', async () => {
    const sender = await personalSender({} as never, accountList);
    expect(sender?.api.accountId).toBe('acc');
    expect(sender?.folders).toEqual({ drafts: 'dr', sent: 'se' });
  });

  it('is absent without a personal account, without Drafts or Sent, and offline', async () => {
    expect(await personalSender({} as never, [accountList[1]!])).toBeNull();
    mocks.mailboxes.mockResolvedValue({ list: [{ id: 'dr', role: 'drafts' }] });
    expect(await personalSender({} as never, accountList)).toBeNull();
    mocks.mailboxes.mockRejectedValue(new JmapNetworkError(new Error('offline')));
    expect(await personalSender({} as never, accountList)).toBeNull();
  });

  it('passes on other failures', async () => {
    mocks.mailboxes.mockRejectedValue(new Error('forbidden'));
    await expect(personalSender({} as never, accountList)).rejects.toThrow('forbidden');
  });
});

describe('push', () => {
  it('follows the changes of the server: mail, and calendar and contacts', async () => {
    const onCollaboration = vi.fn();
    const onMail = vi.fn();
    await connect(undefined, onCollaboration, onMail);
    const stream = streams[0]!;
    expect(stream.types).toEqual(expect.arrayContaining(['Email', 'Mailbox', 'EmailSubmission', 'CalendarEvent', 'ContactCard']));
    stream.onStateChange({ changed: { acc: { Email: 's1' } } });
    expect(mocks.controller.onStateChange).toHaveBeenCalledWith({ changed: { acc: { Email: 's1' } } });
    expect(onMail).toHaveBeenCalledTimes(1);
    expect(onCollaboration).not.toHaveBeenCalled();
    stream.onStateChange({ changed: { acc: { CalendarEvent: 's2' } } });
    expect(onCollaboration).toHaveBeenCalledTimes(1);
    expect(onMail).toHaveBeenCalledTimes(1);
  });

  it('catches up with what changed while the stream was down', async () => {
    vi.useFakeTimers();
    mocks.subscribe.mockRejectedValueOnce(new Error('down'));
    const onCollaboration = vi.fn();
    await connect(undefined, onCollaboration, vi.fn());
    await vi.advanceTimersByTimeAsync(5000);
    expect(mocks.subscribe).toHaveBeenCalledTimes(2);
    expect(mocks.controller.onStateChange).toHaveBeenCalledWith({
      '@type': 'StateChange',
      changed: { acc: { Email: 'resync', Mailbox: 'resync' } },
    });
    expect(onCollaboration).toHaveBeenCalled();
  });
});

describe('signing out', () => {
  it('stops the stream and deletes the local copy of every account of the session', async () => {
    const deleted: string[] = [];
    vi.stubGlobal('indexedDB', {
      deleteDatabase: (name: string) => {
        deleted.push(name);
        const request: { onsuccess?: () => void } = {};
        queueMicrotask(() => request.onsuccess?.());
        return request;
      },
    });
    const ready = await connect(undefined, vi.fn(), vi.fn());
    await ready.forget();
    expect(stops[0]).toHaveBeenCalled();
    expect(mocks.store.close).toHaveBeenCalled();
    expect(deleted.sort()).toEqual(['nexus-mail:acc', 'nexus-mail:shared']);
    ready.stop();
  });
});

describe('addresses to suggest', () => {
  it('writes the name and the address of every address of every card, or the address alone', async () => {
    const contacts = {
      search: vi.fn((_text: string, _limit: number) =>
        Promise.resolve([
          { name: { full: 'Anna Nowak' }, emails: { a: { address: 'anna@example.pl' }, b: { address: 'anna@firma.pl' } } },
          { name: null, emails: { a: { address: 'ola@example.pl' } } },
          { name: { full: 'Bez adresu' }, emails: null },
        ]),
      ),
    };
    await expect(suggestAddresses(contacts as never, 'an')).resolves.toEqual([
      'Anna Nowak <anna@example.pl>',
      'Anna Nowak <anna@firma.pl>',
      'ola@example.pl',
    ]);
    expect(contacts.search).toHaveBeenCalledWith('an', 10);
  });
});

describe('delivering what waited in the outbox: drafts of earlier attempts and protected bytes', () => {
  const identity = { id: 'i1', name: 'Jan', email: 'jan@example.com', textSignature: '' };
  const folders = () => ({ drafts: 'drafts', sent: 'sent' });
  const entry = (kind: 'send' | 'draft', over: Partial<QueuedMessage> = {}): OutboxEntry<QueuedMessage> =>
    ({
      id: 'w1',
      kind,
      payload: {
        kind,
        identityId: 'i1',
        fields: { identityId: 'i1', to: 'anna@example.com', cc: '', bcc: '', subject: 'Plan', text: 'Treść', attachments: [] },
        ...over,
      },
    }) as unknown as OutboxEntry<QueuedMessage>;

  function api(found: { id: string; mailboxIds: Record<string, boolean> }[] = []) {
    return {
      identities: vi.fn(() => Promise.resolve({ list: [identity] })),
      emails: vi.fn(() => Promise.resolve({ list: found })),
      saveDraft: vi.fn((..._args: unknown[]) => Promise.resolve('d1')),
      importDraft: vi.fn((..._args: unknown[]) => Promise.resolve('raw-1')),
      submit: vi.fn((..._args: unknown[]) => Promise.resolve('s1')),
    };
  }

  it('continues with the draft an earlier attempt stored when it is still in Drafts', async () => {
    const server = api([{ id: 'd9', mailboxIds: { drafts: true } }]);
    await outboxDelivery(server as never, folders)(entry('send', { deliveryDraftId: 'd9' }));
    expect(server.saveDraft).toHaveBeenCalledWith(expect.anything(), 'drafts', 'd9');
    expect(server.submit).toHaveBeenCalled();
  });

  it('does not send a message again when its draft is gone, but stores a draft again', async () => {
    const server = api([]);
    await outboxDelivery(server as never, folders)(entry('send', { deliveryDraftId: 'd9' }));
    expect(server.submit).not.toHaveBeenCalled();
    await outboxDelivery(server as never, folders)(entry('draft', { deliveryDraftId: 'd9' }));
    expect(server.saveDraft).toHaveBeenCalledTimes(1);
  });

  it('notes the draft it stored', async () => {
    const remember = vi.fn(() => Promise.resolve());
    await outboxDelivery(api() as never, folders)(entry('draft'), remember);
    expect(remember).toHaveBeenCalledWith({ deliveryDraftId: 'd1' });
  });

  it('delivers protected bytes as a draft or as a message, at the chosen time', async () => {
    const sealed = { message: btoa('abc'), from: 'jan@example.com', recipients: ['anna@example.com'] };
    const server = api();
    const deliver = outboxDelivery(server as never, folders);
    await deliver(entry('draft', { sealed }));
    expect(server.importDraft).toHaveBeenCalled();
    expect(server.submit).not.toHaveBeenCalled();
    await deliver(entry('send', { sealed, sendAt: '2026-12-01T08:00:00.000Z' }));
    await deliver(entry('send', { sealed }));
    expect(server.submit).toHaveBeenCalledTimes(2);
    expect((server.submit.mock.calls[0]![0] as { sendAt: { at: Date } }).sendAt.at.toISOString()).toBe('2026-12-01T08:00:00.000Z');
  });

  it('refuses a message the check does not accept, with the reason', async () => {
    const server = api();
    const bad = entry('send', { fields: { identityId: 'i1', to: 'not an address', cc: '', bcc: '', subject: '', text: '' } as never });
    await expect(outboxDelivery(server as never, folders)(bad)).rejects.toThrow();
    expect(server.submit).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
