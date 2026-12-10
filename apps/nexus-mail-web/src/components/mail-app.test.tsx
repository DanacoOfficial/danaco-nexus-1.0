// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/mail-app.test.tsx
// Responsibility:   Implements mail-app.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_STATE, type MailState } from '../client/mail-state';
import { messages } from '../i18n/messages';

const t = messages('pl');

const hoisted = vi.hoisted(() => ({
  open: vi.fn(),
  subscribe: vi.fn(),
  controller: null as unknown,
  accounts: [] as { id: string; name: string; personal: boolean }[],
  opened: [] as string[],
  push: null as unknown,
  enable: vi.fn(),
  outbox: [] as unknown[],
}));

vi.mock('@nexus-mail/jmap-client', async (original) => ({
  ...(await original<typeof import('@nexus-mail/jmap-client')>()),
  JmapClient: class {
    accounts() {
      return Promise.resolve(hoisted.accounts);
    }
    accountId() {
      return Promise.reject(new Error('no such capability in the test double'));
    }
  },
  WebPushApi: class {},
  MailApi: class {
    static open = hoisted.open;
    readonly emails = () => Promise.resolve({ list: [] });
    readonly conversation = () => Promise.resolve([]);
    readonly mailboxes = () => Promise.resolve({ list: [{ id: 'in', role: 'inbox' }] });
    readonly page = () =>
      Promise.resolve({
        query: { ids: [`m-${this.accountId}`], total: 1 },
        emails: {
          list: [
            {
              id: `m-${this.accountId}`,
              receivedAt: '2026-09-30T08:00:00Z',
              subject: `Poczta ${this.accountId}`,
              from: null,
              // The fields of a list entry the inboxes of all accounts read (keywords are always there in JMAP).
              keywords: {},
              preview: '',
              hasAttachment: false,
            },
          ],
        },
      });
    constructor(
      _client: unknown,
      readonly accountId: string,
    ) {
      hoisted.opened.push(accountId);
    }
  },
  subscribe: hoisted.subscribe,
}));

vi.mock('@nexus-mail/sync', () => ({
  IndexedDbStore: {
    open: () => Promise.resolve({ close: () => undefined }),
    databaseName: (accountId: string) => `nexus-mail:${accountId}`,
  },
  // The in-memory index of opened encrypted messages sits on a store of this kind (nothing is read from it here).
  MemoryStore: class {},
  SyncEngine: class {
    cacheBody = () => Promise.resolve();
    cachedBody = () => Promise.resolve(undefined);
    localEmails = () => Promise.resolve([]);
  },
  Outbox: class {
    list = () => Promise.resolve(hoisted.outbox);
    flush = () => Promise.resolve({ delivered: [], failed: [], offline: false });
    put = () => Promise.resolve();
    remove = () => Promise.resolve();
    retry = () => Promise.resolve();
  },
}));

vi.mock('../client/collaboration', () => {
  const notesState = { notes: [], folders: [], loaded: true, online: true, pending: 0, failed: false };
  return {
    createCollaboration: () =>
      Promise.resolve({
        planner: null,
        people: null,
        principals: null,
        notes: {
          subscribe: () => () => undefined,
          snapshot: () => notesState,
          start: () => Promise.resolve(),
          sync: () => Promise.resolve(),
          setOnline: () => Promise.resolve(),
          rootFolder: () => undefined,
        },
      }),
  };
});

vi.mock('./rich-editor', async () => {
  const react = await import('react');
  interface FakeProps {
    t: Record<string, string>;
    initialHtml: string;
    editorRef: { current: unknown };
    onChange: () => void;
  }
  return {
    setSignature: vi.fn(),
    RichEditor: ({ t: texts, initialHtml, editorRef, onChange }: FakeProps) => {
      editorRef.current = { getHTML: () => initialHtml };
      return react.createElement('textarea', { 'aria-label': texts['messageBody'], onChange });
    },
  };
});

class FakeController {
  state: MailState = INITIAL_STATE;
  listeners = new Set<() => void>();
  calls: [string, ...unknown[]][] = [];
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  snapshot = () => this.state;
  set(patch: Partial<MailState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
  record =
    (name: string) =>
    (...args: unknown[]) => {
      this.calls.push([name, ...args]);
      return Promise.resolve();
    };
  start = this.record('start');
  openMailbox = this.record('openMailbox');
  search = this.record('search');
  loadMore = this.record('loadMore');
  open = this.record('open');
  select = this.record('select');
  selectAll = this.record('selectAll');
  selectAllInFolder = this.record('selectAllInFolder');
  clearSelection = this.record('clearSelection');
  step = this.record('step');
  move = this.record('move');
  moveToRole = this.record('moveToRole');
  toggleFlag = this.record('toggleFlag');
  togglePin = this.record('togglePin');
  toggleCategory = this.record('toggleCategory');
  setFollowUp = this.record('setFollowUp');
  snooze = this.record('snooze');
  wakeSnoozed = this.record('wakeSnoozed');
  reportPhishing = this.record('reportPhishing');
  setKeyword = this.record('setKeyword');
  setOnline = this.record('setOnline');
  refresh = this.record('refresh');
  setOutbox = this.record('setOutbox');
  onStateChange = this.record('onStateChange');
  createFolder = this.record('createFolder');
  // A whole JMAP identity: the server always gives the signatures, empty when there is none.
  identities = () =>
    Promise.resolve([
      {
        id: 'i1',
        name: 'Jan',
        email: 'jan@example.com',
        replyTo: null,
        bcc: null,
        textSignature: '',
        htmlSignature: '',
        mayDelete: false,
      },
    ]);
  mailbox = (role: string) => this.state.mailboxes.find((entry) => entry.role === role);
  dismissRejected = () => {
    this.set({ rejected: 0, rejections: [] });
  };
}

vi.mock('../client/mail-controller', () => ({
  MailController: class {
    constructor() {
      return hoisted.controller as object;
    }
  },
}));

vi.mock('../client/notifications', () => ({
  browserPush: () => hoisted.push,
  enableNotifications: (...args: unknown[]) => hoisted.enable(...args) as Promise<string>,
}));

const { MailApp, deleteReplica, keepSubscribed } = await import('./mail-app');

describe('keepSubscribed', () => {
  it('reopens a stream that failed or ended and catches up after each reconnect', async () => {
    vi.useFakeTimers();
    const closes: (() => void)[] = [];
    const ended: (() => void)[] = [];
    const open = vi
      .fn<(onClose: () => void) => Promise<() => void>>()
      .mockRejectedValueOnce(new Error('down'))
      .mockImplementation((onClose) => {
        ended.push(onClose);
        const close = vi.fn();
        closes.push(close);
        return Promise.resolve(close);
      });
    const reconnected = vi.fn();
    const stop = keepSubscribed(open, reconnected, (attempt) => 1000 * (attempt + 1));
    await vi.advanceTimersByTimeAsync(1000);
    expect(open).toHaveBeenCalledTimes(2);
    expect(reconnected).toHaveBeenCalledTimes(1);
    ended[0]!();
    await vi.advanceTimersByTimeAsync(1000);
    expect(open).toHaveBeenCalledTimes(3);
    expect(reconnected).toHaveBeenCalledTimes(2);
    stop();
    expect(closes[1]).toHaveBeenCalled();
    ended[1]!();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(open).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('closes a stream that opens after it was stopped', async () => {
    const close = vi.fn();
    let resolve: (stream: () => void) => void = () => undefined;
    const stop = keepSubscribed(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
      vi.fn(),
    );
    stop();
    resolve(close);
    await Promise.resolve();
    expect(close).toHaveBeenCalled();
  });
});

describe('deleteReplica', () => {
  it('settles on success, failure and a database blocked by another tab', async () => {
    for (const outcome of ['onsuccess', 'onerror', 'onblocked'] as const) {
      const deleting: Partial<Record<typeof outcome, () => void>> = {};
      const factory = { deleteDatabase: () => deleting } as unknown as IDBFactory;
      const settled = deleteReplica(factory, 'nexus-mail:acc');
      deleting[outcome]?.();
      await expect(settled).resolves.toBeUndefined();
    }
  });
});

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 800 });
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 480 });
  vi.stubGlobal('indexedDB', {});
});

let controller: FakeController;
const stop = vi.fn();

const account = {
  accountId: 'acc',
  emails: () => Promise.resolve({ list: [] }),
  conversation: () => Promise.resolve([]),
  vacation: () => Promise.resolve(undefined),
  setVacation: () => Promise.resolve(),
  sieveScript: () => Promise.resolve(null),
  saveSieveScript: () => Promise.resolve(),
};

beforeEach(() => {
  hoisted.accounts = [];
  hoisted.opened = [];
  hoisted.outbox = [];
  window.history.replaceState(null, '', '#/mail/list');
  controller = new FakeController();
  hoisted.controller = controller;
  hoisted.open.mockResolvedValue(account);
  hoisted.subscribe.mockImplementation(
    (_client: unknown, options: { onStateChange: (change: unknown) => void }) => {
      options.onStateChange({ changed: {} });
      options.onStateChange({ changed: { acc: { CalendarEvent: 's2' } } });
      return Promise.resolve(stop);
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn((input: unknown) => {
      const url = String(input);
      if (url.endsWith('/api/control/external-accounts/capabilities')) {
        return Promise.resolve(
          Response.json({
            enabled: false,
            maxAccounts: 0,
            providers: { imap: false, ews: false, gmail: false, microsoft: false },
          }),
        );
      }
      if (url.includes('/api/control/')) return Promise.resolve(Response.json([]));
      return Promise.resolve(Response.json({ location: '/bye' }));
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const mailbox = (id: string, role: string | null, name: string) =>
  ({
    id,
    role,
    name,
    parentId: null,
    sortOrder: 0,
    totalEmails: 0,
    unreadEmails: 0,
    totalThreads: 0,
    unreadThreads: 0,
    isSubscribed: true,
    myRights: {},
  }) as never;

const email = {
  id: 'e1',
  threadId: 't',
  mailboxIds: { i: true },
  keywords: {},
  receivedAt: '2026-09-30T10:00:00Z',
  from: [{ name: 'Anna', email: 'anna@example.com' }],
  to: [],
  subject: 'Plan',
  preview: 'p',
  hasAttachment: false,
  textBody: [],
  htmlBody: [],
  bodyValues: {},
  attachments: [],
} as never;

const folders = () => [
  mailbox('i', 'inbox', 'Odebrane'),
  mailbox('d', 'drafts', 'Szkice'),
  mailbox('s', 'sent', 'Wysłane'),
];

async function started() {
  await waitFor(() => {
    expect(controller.calls.some(([name]) => name === 'start')).toBe(true);
  });
}

describe('mail app', () => {
  it('connects, lists, searches and handles keyboard shortcuts', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, origin: 'https://mail.example.com', assign });
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await started();
    expect(controller.calls).toContainEqual(['onStateChange', { changed: {} }]);
    controller.set({
      mailboxes: folders(),
      mailboxId: 'i',
      ids: ['e1'],
      emails: { e1: email },
      online: false,
      error: 'zepsute',
    });
    expect(await screen.findByText(t.offline, { exact: false })).toBeTruthy();
    expect(screen.getByText(t.loadFailed)).toBeTruthy();
    fireEvent.click(screen.getByText('Szkice'));
    expect(controller.calls).toContainEqual(['openMailbox', 'd']);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'from:anna' } });
    fireEvent.submit(screen.getByRole('search'));
    expect(controller.calls).toContainEqual(['search', 'from:anna']);
    for (const key of ['e', '#', 's', 'p', 'j', 'k', 'x', '/']) fireEvent.keyDown(window, { key });
    fireEvent.keyDown(window, { key: 'Delete' });
    fireEvent.keyDown(window, { key: 'Shift' });
    expect(controller.calls.map(([name]) => name)).toEqual(
      expect.arrayContaining(['moveToRole', 'toggleFlag', 'togglePin', 'step']),
    );
    expect(document.activeElement?.id).toBe('nm-search');
    const before = controller.calls.length;
    fireEvent.keyDown(document.activeElement!, { key: 'e' });
    expect(controller.calls).toHaveLength(before);
    fireEvent.keyDown(window, { key: 'c' });
    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    fireEvent.click(screen.getByText(t.compose));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    const deleted: string[] = [];
    vi.stubGlobal('indexedDB', {
      deleteDatabase: (name: string) => {
        deleted.push(name);
        const deleting: { onsuccess?: () => void } = {};
        queueMicrotask(() => deleting.onsuccess?.());
        return deleting;
      },
    });
    fireEvent.click(screen.getByText(t.signOut));
    await waitFor(() => {
      expect(assign).toHaveBeenCalledWith('/bye');
    });
    expect(deleted).toEqual(['nexus-mail:acc']);
    vi.unstubAllGlobals();
    vi.stubGlobal('indexedDB', {});
  });

  it('moves between the modules through the address and the keyboard', async () => {
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await started();
    controller.set({ mailboxes: folders(), mailboxId: 'i' });
    fireEvent.click(await screen.findByRole('button', { name: t.notes }));
    expect(window.location.hash).toBe('#/notes');
    expect(await screen.findByRole('navigation', { name: t.notes })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.moduleMail }));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/mail/list');
    });
    fireEvent.keyDown(window, { key: 'g' });
    fireEvent.keyDown(window, { key: 's' });
    expect(await screen.findByRole('heading', { name: t.settingsAppearance })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.settingsSending }));
    expect(await screen.findByRole('heading', { name: t.settingsSending })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'g' });
    fireEvent.keyDown(window, { key: 'i' });
    await waitFor(() => {
      expect(controller.calls).toContainEqual(['openMailbox', 'i']);
    });
    expect(screen.getByRole('searchbox')).toBeTruthy();
  });

  it('links to the mailbox settings on the same host only when they are configured', async () => {
    window.history.replaceState(null, '', '#/settings/identities');
    const { unmount } = render(
      <MailApp
        email="jan@example.com"
        name="Jan"
        locale="pl"
        settingsUrl="https://poczta.example.com/ustawienia"
      />,
    );
    expect((await screen.findByText(t.mailboxSettings)).getAttribute('href')).toBe(
      'https://poczta.example.com/ustawienia',
    );
    unmount();
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await screen.findByRole('heading', { name: t.settingsIdentities });
    await waitFor(() => {
      expect(screen.queryByText(t.loading)).toBeNull();
    });
    expect(screen.queryByText(t.mailboxSettings)).toBeNull();
  });

  it('opens the reader, acts on the message and shows the undo toast', async () => {
    hoisted.open.mockResolvedValue({ ...account, conversation: () => Promise.resolve([email]) });
    render(<MailApp email="jan@example.com" name="" locale="en" />);
    await started();
    expect(screen.getByText('jan@example.com')).toBeTruthy();
    controller.set({
      mailboxes: folders(),
      ids: ['e1', 'gone'],
      emails: { e1: email },
      active: 'e1',
      loading: true,
    });
    const en = messages('en');
    expect(await screen.findByRole('heading', { name: 'Plan' })).toBeTruthy();
    const toolbar = await screen.findByRole('toolbar', { name: en.messageActions });
    await waitFor(() => {
      expect(toolbar.querySelector('button[disabled]')).toBeNull();
    });
    for (const label of [en.archive, en.delete, en.spam, en.flag, en.markUnread, en.pin])
      fireEvent.click(screen.getByRole('button', { name: label }));
    expect(controller.calls).toContainEqual(['setKeyword', ['e1'], '$seen', false]);
    expect(controller.calls).toContainEqual(['moveToRole', 'archive', ['e1']]);
    expect(controller.calls).toContainEqual(['togglePin', ['e1']]);
  });

  it('replies, forwards, sends and undoes from the toast, and opens the dialogs', async () => {
    const submit = vi.fn(() => Promise.resolve('sub1'));
    hoisted.open.mockResolvedValue({
      ...account,
      conversation: () => Promise.resolve([email]),
      saveDraft: () => Promise.resolve('d1'),
      submit,
      cancelSubmission: () => Promise.resolve(true),
      updateEmails: () => Promise.resolve({}),
      destroyEmails: () => Promise.resolve({}),
    });
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await started();
    controller.set({ mailboxes: folders(), ids: ['e1'], emails: { e1: email }, active: 'e1' });
    const toolbar = await screen.findByRole('toolbar', { name: t.messageActions });
    await waitFor(() => {
      expect(toolbar.querySelector('button[disabled]')).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: t.forward }));
    expect((await screen.findByRole('dialog')).textContent).toContain('Fwd: Plan');
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: t.reply }));
    const dialog = await screen.findByRole('dialog');
    await screen.findByText('Jan <jan@example.com>');
    expect(dialog.querySelector<HTMLInputElement>('input[value="Re: Plan"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.send }));
    expect(await screen.findByText(t.sent)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.undo }));
    expect(await screen.findByText(t.undone)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.undo })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(screen.queryByText(t.undone)).toBeNull();

    fireEvent.keyDown(window, { key: '?' });
    const help = await screen.findByRole('heading', { name: t.shortcuts });
    expect(screen.getByText('Ctrl + Enter')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('heading', { name: t.shortcuts })).toBeNull();
    fireEvent.keyDown(window, { key: '?' });
    expect(await screen.findByRole('heading', { name: t.shortcuts })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(screen.queryByRole('heading', { name: t.shortcuts })).toBeNull();
    expect(help).toBeTruthy();
  });

  it('opens a draft from the Drafts folder in the composer', async () => {
    const draft = {
      ...(email as object),
      id: 'e2',
      keywords: { $draft: true },
      subject: 'Szkic',
      mailboxIds: { d: true },
    } as never;
    hoisted.open.mockResolvedValue({ ...account, emails: () => Promise.resolve({ list: [draft] }) });
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await started();
    controller.set({ mailboxes: folders(), mailboxId: 'd', ids: ['e2'], emails: { e2: draft } });
    fireEvent.click(await screen.findByRole('option', { name: /Szkic/ }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(((await screen.findByLabelText(t.subject)) as HTMLInputElement).value).toBe('Szkic');
  });

  it('keeps one draft per compose window while mailbox counts change', async () => {
    let created = 0;
    const saveDraft = vi.fn((_draft: unknown, _folder: string, id?: string) =>
      Promise.resolve(id ?? `d${String(++created)}`),
    );
    hoisted.open.mockResolvedValue({ ...account, saveDraft, destroyEmails: () => Promise.resolve({}) });
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await started();
    controller.set({ mailboxes: folders() });
    const typeSubject = async (subject: string, saves: number) => {
      await screen.findByRole('dialog');
      await screen.findByText('Jan <jan@example.com>');
      fireEvent.change(screen.getByLabelText(t.to), { target: { value: 'anna@example.com' } });
      fireEvent.change(screen.getByLabelText(t.subject), { target: { value: subject } });
      await waitFor(
        () => {
          expect(saveDraft).toHaveBeenCalledTimes(saves);
        },
        { timeout: 4000 },
      );
    };
    fireEvent.keyDown(window, { key: 'c' });
    await typeSubject('Pierwszy', 1);
    controller.set({ mailboxes: folders() });
    await typeSubject('Pierwszy szkic', 2);
    expect(saveDraft.mock.calls.map((call) => call[2])).toEqual([undefined, 'd1']);
    fireEvent.click(screen.getByRole('button', { name: t.discard }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    fireEvent.keyDown(window, { key: 'c' });
    await typeSubject('Drugi', 3);
    expect(saveDraft.mock.calls.at(-1)?.[2]).toBeUndefined();
  }, 15_000);

  it('redirects to sign-in on 401 and reports other failures', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    hoisted.open.mockRejectedValueOnce(Object.assign(new Error('401'), { status: 401 }));
    render(<MailApp email="a@b.pl" name="" locale="pl" />);
    await waitFor(() => {
      expect(assign).toHaveBeenCalledWith('/auth/login');
    });
    cleanup();
    hoisted.open.mockRejectedValueOnce(new Error('awaria'));
    render(<MailApp email="a@b.pl" name="" locale="pl" />);
    expect(await screen.findByText(t.connectFailed)).toBeTruthy();
    cleanup();
    hoisted.open.mockRejectedValueOnce('tekst');
    render(<MailApp email="a@b.pl" name="" locale="pl" />);
    expect(await screen.findByText(t.connectFailed)).toBeTruthy();
    vi.unstubAllGlobals();
    vi.stubGlobal('indexedDB', {});
  });

  it('stops the push stream when unmounted before or after connecting', async () => {
    const early = render(<MailApp email="a@b.pl" name="" locale="pl" />);
    early.unmount();
    await waitFor(() => {
      expect(stop).toHaveBeenCalledTimes(1);
    });
    const late = render(<MailApp email="a@b.pl" name="" locale="pl" />);
    await started();
    late.unmount();
    await waitFor(() => {
      expect(stop).toHaveBeenCalledTimes(2);
    });
  });

  it('shows the mailbox even when the push stream cannot open', async () => {
    hoisted.subscribe.mockRejectedValueOnce(new Error('no stream'));
    const view = render(<MailApp email="a@b.pl" name="" locale="pl" />);
    await started();
    expect(screen.queryByRole('alert')).toBeNull();
    view.unmount();
  });
});

describe('connection', () => {
  it('reports the connection to the controller when the browser goes offline and online', async () => {
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await started();
    controller.set({ mailboxes: folders() });
    // The browser listeners are attached once the session has opened, a moment after the controller starts; on a
    // loaded machine an event sent earlier is lost, so both events are repeated until the controller has seen them.
    await waitFor(() => {
      fireEvent(window, new Event('offline'));
      fireEvent(window, new Event('online'));
      expect(controller.calls).toContainEqual(['setOnline', false]);
      expect(controller.calls).toContainEqual(['setOnline', true]);
    });
  });

  it('tells how many messages wait for a connection', async () => {
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await started();
    act(() => {
      controller.set({ outbox: 2 });
    });
    // The notice appears after the controller state reaches the view, which can take longer on a loaded machine.
    expect(await screen.findByText(t.outboxWaiting.replace('{count}', '2'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.outboxShow }));
    expect(await screen.findByRole('heading', { name: t.settingsOffline })).toBeTruthy();
    expect(await screen.findByText(t.connectionOnline)).toBeTruthy();
  });
});

describe('shared accounts', () => {
  it('switches to a mailbox shared with the user', async () => {
    hoisted.accounts = [
      { id: 'acc', name: 'jan@example.com', personal: true },
      { id: 'shared', name: 'biuro@example.com', personal: false },
    ];
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    const picker = await screen.findByRole('combobox', { name: t.account });
    expect(screen.getByRole('option', { name: `biuro@example.com (${t.shared})` })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.allInboxes }));
    fireEvent.click(await screen.findByText('Poczta shared'));
    await waitFor(() => {
      expect(hoisted.opened.filter((id) => id === 'shared').length).toBeGreaterThan(1);
    });
    fireEvent.change(await screen.findByRole('combobox', { name: t.account }), { target: { value: 'acc' } });
    fireEvent.click(await screen.findByRole('button', { name: t.allInboxes }));
    fireEvent.click(await screen.findByText(t.close));
    expect(picker).toBeTruthy();
  });
});

describe('refused offline changes', () => {
  it('shows what was refused and why, and hides the notice', async () => {
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await started();
    act(() => {
      controller.set({ rejected: 2, rejections: [{ objectId: 'e1', subject: 'Plan', reason: 'notFound' }] });
    });
    expect(await screen.findByText(t.changesRejected)).toBeTruthy();
    expect(screen.getByText(`Plan — ${t.rejectNotFound}`)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: t.close })[0]!);
    expect(screen.queryByText(t.changesRejected)).toBeNull();
  });
});

describe('mail notifications', () => {
  it('offers to turn notifications on in the settings and renews them once allowed', async () => {
    window.history.replaceState(null, '', '#/settings/notifications');
    hoisted.push = {};
    vi.stubGlobal('Notification', { permission: 'default' });
    hoisted.enable
      .mockResolvedValueOnce('denied')
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue('enabled');
    const view = render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    fireEvent.click(await screen.findByRole('button', { name: t.enableNotifications }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.notificationsDenied);
    fireEvent.click(screen.getByRole('button', { name: t.enableNotifications }));
    expect(await screen.findByText(t.notificationsUnsupported)).toBeTruthy();
    view.unmount();

    window.history.replaceState(null, '', '#/settings/notifications');
    vi.stubGlobal('Notification', { permission: 'granted' });
    hoisted.enable.mockReset().mockRejectedValueOnce(new Error('expired')).mockResolvedValue('enabled');
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await waitFor(() => {
      expect(hoisted.enable).toHaveBeenCalled();
    });
    hoisted.push = null;
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
