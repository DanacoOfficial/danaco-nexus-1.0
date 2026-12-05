// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/mail-app-modules.test.tsx
// Responsibility:   Implements mail-app-modules.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_STATE, type MailState } from '../client/mail-state';
import { messages } from '../i18n/messages';

const t = messages('pl');

type Props = Record<string, unknown>;
type Fn = (...args: unknown[]) => unknown;

const hoisted = vi.hoisted(() => ({
  ready: null as unknown,
  openFails: false,
  openPending: false,
  narrow: false,
  captured: {} as Record<string, Props>,
  push: null as unknown,
  enable: vi.fn(),
  notifier: null as unknown,
  counterProposal: vi.fn(),
  createTask: vi.fn(),
  createEvent: vi.fn(),
  reminders: [] as { options: Props; stop: () => void }[],
  sessions: { stopAll: vi.fn(), forgetAll: vi.fn() },
}));

const stub = (name: string) => (props: Props) => {
  hoisted.captured[name] = props;
  return null;
};

vi.mock('../client/account-sessions', () => ({
  AccountSessions: class {
    open = (_account: unknown, onCollaboration: () => void, onMail: () => void) => {
      hoisted.captured['sessions'] = { onCollaboration, onMail };
      if (hoisted.openPending) return new Promise(() => undefined);
      return hoisted.openFails ? Promise.reject(new Error('down')) : Promise.resolve(hoisted.ready);
    };
    stopAll = hoisted.sessions.stopAll;
    forgetAll = hoisted.sessions.forgetAll;
  },
}));
vi.mock('../client/crypto', () => ({
  cryptoServiceFor: () => ({ autocryptForPlain: (email: string) => Promise.resolve(`key:${email}`) }),
  lockAll: vi.fn(),
  personalAccountId: (ready: { api: { accountId: string } }) => ready.api.accountId,
}));
vi.mock('../client/notifications', () => ({
  browserPush: () => hoisted.push,
  enableNotifications: (...args: unknown[]) => hoisted.enable(...args) as Promise<string>,
}));
vi.mock('../client/desktop-notifications', () => ({ desktopNotifier: () => hoisted.notifier }));
vi.mock('../client/service-worker', () => ({
  registerServiceWorker: () => Promise.resolve(),
  clearServiceWorkerCache: () => Promise.resolve(),
}));
vi.mock('../client/external-accounts', () => ({ bffExternalAccounts: () => ({ name: 'external' }) }));
vi.mock('../client/invitations', () => ({
  sendCounterProposal: (...args: unknown[]) => hoisted.counterProposal(...args) as Promise<void>,
}));
vi.mock('../client/use-narrow', () => ({ useNarrow: () => hoisted.narrow }));
vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  plannerCalendar: (planner: unknown) => ({ planner }),
  createTaskFromMessage: (...args: unknown[]) => hoisted.createTask(...args) as Promise<void>,
  createEventFromMessage: (...args: unknown[]) => hoisted.createEvent(...args) as Promise<void>,
  calendarMaterial: () => Promise.resolve([]),
  mailboxMaterial: () => Promise.resolve([]),
  unreadMaterial: () => Promise.resolve([]),
  addProposedEvent: () => Promise.resolve(),
  saveTask: () => Promise.resolve(),
  rescheduleEvent: () => Promise.resolve(),
  ReminderScheduler: class {
    constructor(private readonly options: Props) {}
    start() {
      const entry = { options: this.options, stop: vi.fn() };
      hoisted.reminders.push(entry);
      return entry.stop;
    }
  },
}));
vi.mock('./passphrase-dialog', () => ({ PassphraseDialog: stub('passphrase') }));
vi.mock('./assistant-panel', () => ({ AssistantPanel: stub('assistantPanel') }));
vi.mock('./bulk-bar', () => ({ BulkBar: stub('bulk') }));
vi.mock('./compose-panel', () => ({ ComposePanel: stub('compose') }));
vi.mock('./calendar/calendar-page', () => ({ CalendarPage: stub('calendar') }));
vi.mock('./contacts/contacts-page', () => ({ ContactsPage: stub('contacts') }));
vi.mock('./folder-manager', () => ({ FolderManager: stub('folders') }));
vi.mock('./mail-list', () => ({ MailList: stub('list') }));
vi.mock('./notes/notes-page', () => ({ NotesPage: stub('notes') }));
vi.mock('./reader-pane', () => ({ ReaderPane: stub('reader') }));
vi.mock('./search-help', () => ({ SearchHelp: stub('searchHelp') }));
vi.mock('./settings/settings-page', () => ({ SettingsPage: stub('settings') }));
vi.mock('./shortcuts-help', () => ({ ShortcutsHelp: stub('help') }));
vi.mock('./sidebar', () => ({ Sidebar: stub('sidebar') }));
vi.mock('./status-notices', () => ({ StatusNotices: stub('notices') }));
vi.mock('./tasks/tasks-page', () => ({ TasksPage: stub('tasks') }));
vi.mock('./unified-host', () => ({ UnifiedHost: stub('unified') }));

const { MailApp } = await import('./mail-app');

const mailbox = (id: string, role: string | null, name: string) => ({ id, role, name, parentId: null });
const mailboxes = [
  mailbox('i', 'inbox', 'Odebrane'),
  mailbox('d', 'drafts', 'Szkice'),
  mailbox('s', 'sent', 'Wysłane'),
  mailbox('a', 'archive', 'Archiwum'),
  mailbox('t', 'trash', 'Kosz'),
];

const summary = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  threadId: `t-${id}`,
  mailboxIds: { i: true },
  keywords: {},
  receivedAt: '2026-09-30T10:00:00Z',
  from: [{ name: 'Anna', email: 'anna@example.com' }],
  to: [],
  subject: 'Plan',
  preview: 'p',
  hasAttachment: false,
  ...over,
});

const full = (over: Record<string, unknown> = {}) => ({
  ...summary('e1'),
  textBody: [],
  htmlBody: [],
  bodyValues: {},
  attachments: [],
  to: [{ name: null, email: 'jan@example.com' }],
  cc: [{ name: null, email: 'ola@example.com' }],
  ...over,
});

class FakeController {
  state: MailState = INITIAL_STATE;
  listeners = new Set<() => void>();
  calls: [string, ...unknown[]][] = [];
  identityList: unknown[] = [{ id: 'i1', name: 'Jan', email: 'jan@example.com' }, { id: 'i2', name: 'Biuro', email: 'biuro@example.com' }];
  identitiesFail: Error | null = null;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  snapshot = () => this.state;
  set(patch: Partial<MailState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
  identities = () => (this.identitiesFail ? Promise.reject(this.identitiesFail) : Promise.resolve(this.identityList));
  mailbox = (role: string) => this.state.mailboxes.find((entry) => entry.role === role);
}

function makeController() {
  const base = new FakeController();
  return new Proxy(base, {
    get(target, key: string) {
      if (key in target) return (target as unknown as Record<string, unknown>)[key];
      return (...args: unknown[]) => {
        target.calls.push([key, ...args]);
        return Promise.resolve();
      };
    },
  });
}

let controller: ReturnType<typeof makeController>;

function makeSettings(over: Record<string, unknown> = {}) {
  const base = {
    language: 'auto',
    timeZone: '',
    readingPane: 'right',
    density: 'comfortable',
    undoSeconds: 10,
    categories: [{ id: 'c1', name: 'Praca' }],
    calendarFeeds: [],
    taskLists: [],
    defaultReminderMinutes: null,
    receiptPolicy: 'ask',
    phishingReportAddress: 'phishing@example.com',
    shortcuts: {},
    defaultIdentityId: 'i2',
    ...over,
  };
  const state = { settings: base, loaded: true, error: false };
  return { subscribe: () => () => undefined, snapshot: () => state, update: vi.fn(() => Promise.resolve()), load: vi.fn() };
}

function makePlanner(objects: unknown[] = []) {
  const state = { objects, loaded: true, calendars: [{ id: 'cal1' }] };
  return {
    snapshot: () => state,
    start: vi.fn(),
    sync: vi.fn(),
    setOnline: vi.fn(),
    refreshFeeds: vi.fn(),
  };
}

function makeReady(over: { calendar?: boolean; people?: boolean; contacts?: boolean; accounts?: number; settings?: Record<string, unknown> } = {}) {
  const planner = over.calendar === false ? null : makePlanner([
    { '@type': 'Event', uid: 'u1', start: '2026-10-05T09:00:00', title: 'Starszy' },
    { '@type': 'Event', uid: 'u2', start: '2026-11-05T09:00:00', title: 'Nowszy' },
    { '@type': 'Task', uid: 'u3', title: 'Zadanie' },
    { '@type': 'Event', uid: 'u4', title: 'Bez terminu' },
  ]);
  const notes = {
    start: vi.fn(),
    sync: vi.fn(),
    setOnline: vi.fn(),
    create: vi.fn(() => Promise.resolve()),
  };
  const people = over.people === false ? null : { start: vi.fn(), sync: vi.fn(), setOnline: vi.fn(), suggest: vi.fn(() => Promise.resolve([{ name: 'Anna', email: 'anna@example.com' }, { name: 'b@example.com', email: 'b@example.com' }])) };
  const settings = makeSettings(over.settings);
  const outbox = {
    list: vi.fn(() => Promise.resolve([] as unknown[])),
    put: vi.fn(() => Promise.resolve()),
    retry: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
    flush: vi.fn(() => Promise.resolve({ delivered: [] as unknown[], failed: [], offline: false })),
  };
  const accounts = Array.from({ length: over.accounts ?? 1 }, (_value, index) => ({
    id: index === 0 ? 'acc' : `shared${String(index)}`,
    name: index === 0 ? 'jan@example.com' : `wspolna${String(index)}@example.com`,
    personal: index === 0,
  }));
  return {
    client: { download: vi.fn() },
    controller,
    protectedIndex: { name: 'index' },
    settings,
    api: { accountId: 'acc', sendReadReceipt: vi.fn(() => Promise.resolve()), upload: vi.fn() },
    reader: { email: vi.fn(() => Promise.resolve({ value: full() })) },
    uploads: {},
    outbox,
    templates: { list: vi.fn(() => Promise.resolve([])) },
    sharing: null,
    contacts:
      over.contacts === false
        ? null
        : {
            name: 'contacts',
            search: vi.fn(() => Promise.resolve([{ name: { full: 'Anna' }, emails: { a: { address: 'anna@example.com' } } }])),
          },
    calendar: over.calendar === false ? null : { name: 'calendar' },
    notes: {},
    collaboration: { planner, people, notes, principals: null },
    appPasswords: {},
    mailAccounts: accounts,
    push: { name: 'push' },
    stop: vi.fn(),
    forget: vi.fn(),
  };
}

const fn = (props: unknown, name: string): Fn => {
  const found = (props as Props)[name];
  if (typeof found !== 'function') throw new Error(`No ${name} in the props`);
  return found as Fn;
};
const captured = (name: string) => hoisted.captured[name]!;
const actions = () => captured('reader')['actions'] as Record<string, Fn>;
const call = async (work: () => unknown) => {
  await act(async () => {
    await work();
  });
};

async function boot(options: Parameters<typeof makeReady>[0] = {}, route = '#/mail/list', props: { assistant?: boolean } = {}) {
  hoisted.ready = makeReady(options);
  window.history.replaceState(null, '', route);
  render(<MailApp email="jan@example.com" name="Jan" locale="pl" {...props} />);
  await screen.findByRole('button', { name: t.allInboxes });
  return hoisted.ready as ReturnType<typeof makeReady>;
}

async function withActive(patch: Partial<MailState> = {}, options: Parameters<typeof makeReady>[0] = {}, route = '#/mail/list') {
  const ready = await boot(options, route);
  await act(async () => {
    controller.set({
      mailboxes: mailboxes as never,
      mailboxId: 'i',
      ids: ['e1'],
      emails: { e1: summary('e1') as never },
      active: 'e1',
      ...patch,
    });
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(captured('reader')).toBeDefined();
  });
  return ready;
}

const calls = (name: string) => controller.calls.filter(([entry]) => entry === name);

beforeEach(() => {
  vi.stubGlobal('indexedDB', {});
  vi.stubGlobal('Notification', Object.assign(vi.fn(), { permission: 'default' }));
  hoisted.captured = {};
  hoisted.openFails = false;
  hoisted.openPending = false;
  hoisted.narrow = false;
  hoisted.push = null;
  hoisted.notifier = null;
  hoisted.reminders = [];
  for (const mock of [hoisted.enable, hoisted.counterProposal, hoisted.createTask, hoisted.createEvent]) mock.mockReset();
  hoisted.counterProposal.mockResolvedValue(undefined);
  hoisted.createTask.mockResolvedValue(undefined);
  hoisted.createEvent.mockResolvedValue(undefined);
  controller = makeController();
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json({ location: '/bye' }))));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('modules', () => {
  it('shows the calendar with the actions of the app', async () => {
    const ready = await boot({}, '#/calendar');
    const page = captured('calendar');
    await call(() => fn(page, 'onToast')('Zapisano'));
    expect(await screen.findByText('Zapisano')).toBeTruthy();
    await call(() => fn(page, 'onOpenBooking')());
    expect(window.location.hash).toBe('#/settings/booking');
    await call(() => fn(page, 'updateFeeds')(['https://f.pl/a.ics']));
    expect(ready.settings.update).toHaveBeenCalledWith({ calendarFeeds: ['https://f.pl/a.ics'] });
    expect(page['me']).toEqual({ address: 'jan@example.com', name: 'Jan' });
  });

  it('adds the identities to the addresses of the calendar, and keeps the account address when they cannot be read', async () => {
    await boot({}, '#/calendar');
    await waitFor(() => {
      expect(captured('calendar')['addresses']).toEqual(['jan@example.com', 'biuro@example.com', 'jan@example.com']);
    });
    cleanup();
    hoisted.captured = {};
    controller = makeController();
    controller.identitiesFail = new Error('boom');
    await boot({}, '#/calendar');
    await Promise.resolve();
    expect(captured('calendar')['addresses']).toEqual(['jan@example.com']);
  });

  it('uses the remembered identities when the server cannot be reached', async () => {
    controller.identitiesFail = new JmapNetworkError(new Error('offline'));
    localStorage.setItem('nm-identities', '[]');
    await boot({}, '#/calendar');
    await Promise.resolve();
    expect(captured('calendar')['addresses']).toEqual(['jan@example.com']);
  });

  it('shows the task lists and keeps the chosen ones', async () => {
    const ready = await boot({}, '#/tasks');
    const page = captured('tasks');
    await call(() => fn(page, 'setTaskLists')(['l1']));
    expect(ready.settings.update).toHaveBeenCalledWith({ taskLists: ['l1'] });
    await call(() => fn(page, 'onToast')('Gotowe'));
    expect(await screen.findByText('Gotowe')).toBeTruthy();
  });

  it('opens a new message for a contact', async () => {
    await boot({}, '#/contacts');
    controller.set({ mailboxes: mailboxes as never });
    await call(() => fn(captured('contacts'), 'onCompose')('anna@example.com'));
    await waitFor(() => {
      expect(captured('compose')).toBeDefined();
    });
    expect(captured('compose')['seed']).toEqual({ draft: { to: ['anna@example.com'], subject: '', text: '' } });
    await call(() => fn(captured('contacts'), 'onToast')('Dodano'));
    expect(await screen.findByText('Dodano')).toBeTruthy();
  });

  it('opens a note link to a message in the search, and to an event in the calendar', async () => {
    await boot({}, '#/notes');
    const page = captured('notes');
    expect((page['targets'] as { events: unknown[] }).events).toHaveLength(3);
    await call(() => fn(page, 'onOpenLink')({ type: 'message', title: 'Plan', ref: 'm' }));
    expect(calls('search')).toContainEqual(['search', 'Plan']);
    expect(window.location.hash).toBe('#/mail/list');
    await call(() => fn(page, 'onOpenLink')({ type: 'event', title: 'Nowszy', ref: 'u2' }));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/calendar/week/2026-11-05');
    });
    await call(() => fn(page, 'onOpenLink')({ type: 'event', title: 'Brak', ref: 'zzz' }));
    await call(() => fn(captured('notes'), 'onToast')('Notatka'));
    expect(await screen.findByText('Notatka')).toBeTruthy();
  });

  it('says a module is unavailable when the server does not offer it', async () => {
    await boot({ calendar: false, people: false, contacts: false }, '#/calendar');
    expect(await screen.findByText(t.moduleUnavailable)).toBeTruthy();
    cleanup();
    hoisted.captured = {};
    await boot({ calendar: false, people: false, contacts: false }, '#/contacts');
    expect(await screen.findByText(t.moduleUnavailable)).toBeTruthy();
  });

  it('gives the settings the folder actions, the outbox and the notification choice', async () => {
    const ready = await boot({}, '#/settings/offline');
    const context = captured('settings')['context'] as Record<string, unknown>;
    const folderActions = context['folderActions'] as Record<string, Fn>;
    await call(() => folderActions['create']!('Nowy', null));
    await call(() => folderActions['rename']!('f1', 'Inny'));
    await call(() => folderActions['move']!('f1', 'f2'));
    await call(() => folderActions['subscribe']!('f1', true));
    await call(() => folderActions['remove']!('f1', false));
    expect(calls('createFolder')).toEqual([['createFolder', 'Nowy', null]]);
    expect(calls('deleteFolder')).toEqual([['deleteFolder', 'f1', false]]);
    await call(() => fn(context, 'updateSettings')({ density: 'compact' }));
    expect(ready.settings.update).toHaveBeenCalledWith({ density: 'compact' });
    const outbox = context['outbox'] as Record<string, Fn>;
    await call(() => outbox['list']!());
    await call(() => outbox['retry']!('o1'));
    expect(ready.outbox.retry).toHaveBeenCalledWith('o1');
    await call(() => outbox['remove']!('o1'));
    expect(ready.outbox.remove).toHaveBeenCalledWith('o1');
    expect(calls('setOutbox').at(-1)).toEqual(['setOutbox', 0]);
    await call(() => fn(context, 'clearLocalCopy')());
    expect(hoisted.sessions.forgetAll).toHaveBeenCalled();
    expect(await (context['identities'] as Fn)()).toHaveLength(2);
    await call(() => fn(context, 'onClose')());
    await waitFor(() => {
      expect(window.location.hash).toBe('#/mail/list');
    });
    expect(context['keyAccountId']).toBe('acc');
    expect(context['connectHost']).toBe('mail.example.com');
  });

  it('turns notifications on from the settings only where the browser supports them', async () => {
    hoisted.push = {};
    hoisted.enable.mockResolvedValueOnce('enabled').mockRejectedValueOnce(new Error('x'));
    await boot({}, '#/settings/notifications');
    const first = (captured('settings')['context'] as { notifications: { supported: boolean; enable: Fn } }).notifications;
    expect(first.supported).toBe(true);
    await call(() => first.enable());
    await call(() => first.enable());
    expect(hoisted.enable).toHaveBeenCalledTimes(2);
    cleanup();
    hoisted.captured = {};
    hoisted.push = null;
    await boot({}, '#/settings/notifications');
    const second = (captured('settings')['context'] as { notifications: { supported: boolean; enable: Fn } }).notifications;
    expect(second.supported).toBe(false);
    await call(() => second.enable());
    expect(hoisted.enable).toHaveBeenCalledTimes(2);
  });
});

describe('actions on the open message', () => {
  it('acts on the message that is open', async () => {
    await withActive();
    const act2 = actions();
    await call(() => act2['archive']!());
    await call(() => act2['remove']!());
    await call(() => act2['spam']!());
    await call(() => act2['toggleFlag']!());
    await call(() => act2['setFollowUp']!('2026-12-01'));
    await call(() => act2['togglePin']!());
    await call(() => act2['markUnread']!());
    await call(() => act2['toggleCategory']!('c1'));
    expect(controller.calls).toEqual(
      expect.arrayContaining([
        ['moveToRole', 'archive', ['e1']],
        ['moveToRole', 'trash', ['e1']],
        ['moveToRole', 'junk', ['e1']],
        ['toggleFlag', ['e1']],
        ['setFollowUp', '2026-12-01', ['e1']],
        ['togglePin', ['e1']],
        ['setKeyword', ['e1'], '$seen', false],
        ['toggleCategory', 'c1', ['e1']],
      ]),
    );
  });

  it('snoozes and says until when, going back to the list on a narrow screen', async () => {
    await withActive();
    const at = new Date('2026-12-01T08:00:00Z');
    await call(() => actions()['snooze']!(at));
    expect(await screen.findByText(new RegExp(t.snoozedUntil))).toBeTruthy();
    expect(calls('snooze')).toEqual([['snooze', at, ['e1']]]);
    cleanup();
    hoisted.narrow = true;
    hoisted.captured = {};
    await withActive({}, {}, '#/mail/reader');
    await call(() => actions()['snooze']!(at));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/mail/list');
    });
  });

  it('reports a phishing message, and opens the report for the address when there is one', async () => {
    await withActive();
    await call(() => actions()['reportPhishing']!());
    await waitFor(() => {
      expect((captured('compose')['seed'] as { report?: { to: string } }).report?.to).toBe('phishing@example.com');
    });
    expect(calls('reportPhishing')).toEqual([['reportPhishing', ['e1']]]);
    cleanup();
    hoisted.captured = {};
    await withActive({}, { settings: { phishingReportAddress: '' } });
    await call(() => actions()['reportPhishing']!());
    expect(captured('compose')).toBeUndefined();
  });

  it('replies and forwards from the reader', async () => {
    await withActive();
    await call(() => actions()['reply']!(full(), true));
    await waitFor(() => {
      expect(captured('compose')['seed']).toMatchObject({ all: true, own: ['jan@example.com'] });
    });
    await call(() => actions()['forward']!(full()));
    await waitFor(() => {
      expect(captured('compose')['seed']).toMatchObject({ forward: expect.anything() });
    });
  });

  it('makes a task and an event from the message, and says when it failed', async () => {
    await withActive({ emails: { e1: summary('e1', { subject: null }) as never } });
    await call(() => actions()['createTask']!());
    expect(await screen.findByText(t.taskCreated)).toBeTruthy();
    expect(hoisted.createTask.mock.calls[0]![1]).toBe(t.noSubject);
    await call(() => actions()['createEvent']!());
    expect(await screen.findByText(t.eventCreated)).toBeTruthy();
    hoisted.createTask.mockRejectedValueOnce(new Error('x'));
    hoisted.createEvent.mockRejectedValueOnce(new Error('x'));
    await call(() => actions()['createTask']!());
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
    await call(() => actions()['createEvent']!());
    expect(screen.getAllByText(t.saveFailed).length).toBeGreaterThan(0);
  });

  it('offers no task or event without a calendar', async () => {
    await withActive({}, { calendar: false });
    expect(actions()['createTask']).toBeUndefined();
    expect(actions()['createEvent']).toBeUndefined();
  });

  it('makes a note from the message, and says when it failed', async () => {
    const ready = await withActive();
    await call(() => actions()['createNote']!());
    expect(await screen.findByText(t.noteCreated)).toBeTruthy();
    expect(ready.collaboration.notes.create).toHaveBeenCalled();
    ready.collaboration.notes.create.mockRejectedValueOnce(new Error('x'));
    await call(() => actions()['createNote']!());
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
    ready.reader.email.mockResolvedValueOnce({ value: null } as never);
    await call(() => actions()['createNote']!());
  });

  it('sends a read receipt from the identity the message was addressed to, or from the first one', async () => {
    const ready = await withActive();
    await call(() => actions()['sendReceipt']!({ id: 'e1', to: [{ email: 'BIURO@example.com' }], cc: undefined }));
    expect(ready.api.sendReadReceipt).toHaveBeenLastCalledWith('e1', 'i2', t.receiptSubject, t.receiptText);
    expect(calls('setKeyword')).toContainEqual(['setKeyword', ['e1'], '$mdnsent', true]);
    await call(() => actions()['sendReceipt']!({ id: 'e2', to: undefined, cc: [{ email: 'nikt@example.com' }] }));
    expect(ready.api.sendReadReceipt).toHaveBeenLastCalledWith('e2', 'i2', t.receiptSubject, t.receiptText);
    controller.identityList = [];
    await expect((actions()['sendReceipt'] as Fn)({ id: 'e3', to: [] })).rejects.toThrow('no identity');
  });

  it('opens the assistant for the message only where the deployment has one', async () => {
    await withActive();
    expect(actions()['assistant']).toBeUndefined();
    cleanup();
    hoisted.captured = {};
    hoisted.ready = makeReady();
    window.history.replaceState(null, '', '#/mail/list');
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" assistant />);
    await waitFor(() => {
      expect(captured('sidebar')).toBeDefined();
    });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never, ids: ['e1'], emails: { e1: summary('e1') as never }, active: 'e1' });
      await Promise.resolve();
    });
    await call(() => actions()['assistant']!([full()]));
    await waitFor(() => {
      expect(captured('assistantPanel')).toBeDefined();
    });
  });

  it('proposes another time from the identity the invitation was sent to', async () => {
    await withActive();
    const invitations = captured('reader')['invitations'] as Record<string, Fn>;
    const invitation = { event: { title: 'Spotkanie' }, me: { address: 'mailto:Biuro@example.com' } };
    const proposal = { start: '2026-12-01T10:00:00', timeZone: 'Europe/Warsaw' };
    await call(() => invitations['onPropose']!(invitation, proposal, 'Czy może później?'));
    const [target, sent, , texts, comment] = hoisted.counterProposal.mock.calls[0]!;
    expect(target).toMatchObject({ identity: { id: 'i2' }, folders: { drafts: 'd', sent: 's' } });
    expect(sent).toBe(invitation);
    expect(texts).toEqual({
      subject: t.rsvpProposeSubject.replace('{title}', 'Spotkanie'),
      body: t.rsvpProposeBody.replace('{title}', 'Spotkanie').replace('{time}', '2026-12-01 10:00 (Europe/Warsaw)'),
    });
    expect(comment).toBe('Czy może później?');
    await call(() => invitations['onPropose']!({ event: { title: 'X' }, me: null }, proposal, ''));
    expect((hoisted.counterProposal.mock.calls[1]![0] as { identity: { id: string } }).identity.id).toBe('i2');
    controller.identityList = [];
    await expect(invitations['onPropose']!(invitation, proposal, '')).rejects.toThrow('no identity');
    await call(() => invitations['onOpenEvent']!({ start: '2026-12-02T09:00:00' }));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/calendar/week/2026-12-02');
    });
    await call(() => invitations['onOpenEvent']!({ start: undefined }));
  });

  it('shows the message instead of the list on a narrow screen, with a way back', async () => {
    hoisted.narrow = true;
    await boot({}, '#/mail/reader');
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never, ids: ['e1'], emails: { e1: summary('e1') as never }, active: 'e1' });
      await Promise.resolve();
    });
    await call(() => fn(captured('reader'), 'onBack')());
    await waitFor(() => {
      expect(window.location.hash).toBe('#/mail/list');
    });
    fireEvent.click(await screen.findByRole('button', { name: t.menu }));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/mail/folders');
    });
  });

  it('says no message is selected while none is open', async () => {
    await boot();
    expect(await screen.findByText(t.noMessageSelected)).toBeTruthy();
  });
});

describe('list, sidebar and header', () => {
  it('opens a message and a draft from the list', async () => {
    const ready = await boot();
    await act(async () => {
      controller.set({
        mailboxes: mailboxes as never,
        ids: ['e1', 'e2'],
        emails: { e1: summary('e1') as never, e2: summary('e2', { keywords: { $draft: true } }) as never },
      });
      await Promise.resolve();
    });
    const list = captured('list');
    await call(() => fn(list, 'onOpen')('e1'));
    expect(calls('open')).toEqual([['open', 'e1']]);
    await call(() => fn(list, 'onOpen')('e2'));
    await waitFor(() => {
      expect((captured('compose')['seed'] as { edit?: { id: string } }).edit).toBeDefined();
    });
    expect(ready.reader.email).toHaveBeenCalledWith('e2');
    ready.reader.email.mockResolvedValueOnce({ value: null } as never);
    await call(() => fn(captured('list'), 'onOpen')('e2'));
  });

  it('opens a message on a narrow screen in the reader', async () => {
    hoisted.narrow = true;
    await boot();
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never, ids: ['e1'], emails: { e1: summary('e1') as never } });
      await Promise.resolve();
    });
    await call(() => fn(captured('list'), 'onOpen')('e1'));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/mail/reader');
    });
  });

  it('passes the selection, paging and dragging of the list on to the controller', async () => {
    await boot();
    const list = captured('list');
    const selection = new Set(['e1']);
    await call(() => fn(list, 'onSelectionChange')(selection));
    await call(() => fn(list, 'onEndReached')());
    expect(calls('select')).toEqual([['select', selection]]);
    expect(calls('loadMore')).toHaveLength(1);
    const setData = vi.fn();
    const event = { dataTransfer: { setData, effectAllowed: '' } };
    fn(list, 'onDragStart')(['e1', 'e2'], event);
    expect(setData).toHaveBeenCalledWith('application/x-nexus-emails', '["e1","e2"]');
    expect(event.dataTransfer.effectAllowed).toBe('move');
  });

  it('adds an example to the search box, and clears the rejected changes', async () => {
    await boot();
    const input = screen.getByRole('searchbox') as HTMLInputElement;
    input.value = 'from:anna';
    await call(() => fn(captured('searchHelp'), 'onPick')('is:unread'));
    expect(input.value).toBe('from:anna is:unread');
    await call(() => fn(captured('notices'), 'onDismiss')());
    expect(calls('dismissRejected')).toHaveLength(1);
    await call(() => fn(captured('notices'), 'onOutbox')());
    expect(window.location.hash).toBe('#/settings/offline');
  });

  it('gives the bulk bar the actions on the selection', async () => {
    await boot();
    const bar = captured('bulk');
    for (const name of ['selectAll', 'selectAllInFolder', 'clear', 'archive', 'remove', 'spam', 'flag', 'pin'])
      await call(() => (bar['actions'] as Record<string, Fn>)[name]!());
    await call(() => (bar['actions'] as Record<string, Fn>)['moveTo']!('a'));
    await call(() => (bar['actions'] as Record<string, Fn>)['markRead']!(true));
    await call(() => (bar['actions'] as Record<string, Fn>)['toggleCategory']!('c1'));
    await call(() => (bar['actions'] as Record<string, Fn>)['snooze']!(new Date(0)));
    await call(() => fn(bar, 'onSelectMode')(true));
    expect(controller.calls.map(([name]) => name)).toEqual(
      expect.arrayContaining(['selectAll', 'selectAllInFolder', 'clearSelection', 'move', 'snooze', 'toggleFlag', 'togglePin']),
    );
  });

  it('moves between folders and categories from the sidebar', async () => {
    await boot();
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never });
      await Promise.resolve();
    });
    const bar = captured('sidebar');
    await call(() => fn(bar, 'onOpen')('a'));
    await call(() => fn(bar, 'onCompose')());
    await call(() => fn(bar, 'onDrop')(['e1'], 'a'));
    await call(() => fn(bar, 'onCategory')('Praca'));
    await call(() => fn(bar, 'onDropCategory')('c1', ['e1']));
    expect(controller.calls).toEqual(
      expect.arrayContaining([
        ['openMailbox', 'a'],
        ['move', 'a', ['e1']],
        ['search', 'label:"Praca"'],
        ['setKeyword', ['e1'], '$label-c1', true],
      ]),
    );
    await call(() => fn(bar, 'onModule')('tasks'));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/tasks');
    });
  });

  it('opens the folder manager and the dialog for a new folder', async () => {
    await boot();
    await call(() => fn(captured('sidebar'), 'onManageFolders')());
    await waitFor(() => {
      expect(captured('folders')['creating']).toBe(false);
    });
    await call(() => fn(captured('folders'), 'onClose')());
    await call(() => fn(captured('sidebar'), 'onNewFolder')());
    await waitFor(() => {
      expect(captured('folders')['creating']).toBe(true);
    });
  });

  it('makes tasks and events from dropped messages, and says when it failed', async () => {
    await boot();
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never, emails: { e1: summary('e1') as never } });
      await Promise.resolve();
    });
    const drop = (target: string, ids: string[]) => call(() => fn(captured('sidebar'), 'onDropToModule')(target, ids));
    await drop('tasks', ['e1', 'unknown']);
    expect(hoisted.createTask).toHaveBeenCalledTimes(2);
    expect(hoisted.createTask.mock.calls[1]![1]).toBe(t.noSubject);
    expect(await screen.findByText(t.taskCreated)).toBeTruthy();
    await drop('calendar', ['e1']);
    expect(await screen.findByText(t.eventCreated)).toBeTruthy();
    hoisted.createEvent.mockRejectedValueOnce(new Error('x'));
    await drop('calendar', ['e1']);
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
    hoisted.createTask.mockRejectedValueOnce(new Error('x'));
    await drop('tasks', ['e1']);
  });

  it('ignores a message dropped on the calendar when there is none', async () => {
    await boot({ calendar: false });
    await call(() => fn(captured('sidebar'), 'onDropToModule')('tasks', ['e1']));
    expect(hoisted.createTask).not.toHaveBeenCalled();
  });

  it('switches between mailboxes and opens the unified inbox', async () => {
    await boot({ accounts: 2 });
    const picker = await screen.findByRole('combobox', { name: t.account });
    fireEvent.change(picker, { target: { value: 'shared1' } });
    fireEvent.click(screen.getByRole('button', { name: t.allInboxes }));
    await waitFor(() => {
      expect(captured('unified')).toBeDefined();
    });
    await call(() => fn(captured('unified'), 'onOpenAccount')('acc'));
    fireEvent.click(screen.getByRole('button', { name: t.allInboxes }));
    await call(() => fn(captured('unified'), 'onClose')());
  });

  it('opens the assistant from the header and turns its answer into a reply or a new message', async () => {
    await boot({}, '#/mail/list', { assistant: true });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never });
      await Promise.resolve();
    });
    fireEvent.click(await screen.findByRole('button', { name: t.assistant }));
    await waitFor(() => {
      expect(captured('assistantPanel')).toBeDefined();
    });
    await call(() => fn(captured('assistantPanel'), 'onDraft')({ text: 'Odpowiedź' }));
    await waitFor(() => {
      expect(captured('compose')['seed']).toEqual({ draft: { text: 'Odpowiedź' } });
    });
    await call(() => fn(captured('compose'), 'onClose')());
    await call(() => actions);
  });

  it('gives the assistant the mailbox, the calendar and the means to change them', async () => {
    await boot({}, '#/mail/list', { assistant: true });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never });
      await Promise.resolve();
    });
    fireEvent.click(await screen.findByRole('button', { name: t.assistant }));
    await waitFor(() => {
      expect(captured('assistantPanel')).toBeDefined();
    });
    const host = captured('assistantPanel')['host'] as Record<string, unknown>;
    await expect(fn(host, 'searchMailbox')('plan')).resolves.toEqual([]);
    await expect(fn(host, 'unread')()).resolves.toEqual([]);
    await expect(fn(host, 'calendar')()).resolves.toEqual([]);
    expect(host['categories']).toEqual([{ id: 'c1', name: 'Praca' }]);
    expect(host['timeZone']).toBeTruthy();
    expect(fn(host, 'now')()).toBeInstanceOf(Date);
    await expect(fn(host, 'addEvent')({ title: 'X' })).resolves.toBeUndefined();
    await expect(fn(host, 'addTask')({ title: 'X' })).resolves.toBeUndefined();
    await expect(fn(host, 'reschedule')({ id: 'e' })).resolves.toBeUndefined();
    await call(() => fn(host, 'categorize')('e1', 'c1'));
    expect(calls('toggleCategory')).toContainEqual(['toggleCategory', 'c1', ['e1']]);
    await call(() => fn(captured('assistantPanel'), 'onClose')());
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: t.assistant })).not.toBeNull();
    });
  });

  it('tells the assistant when there is no calendar, and gives it no inbox to read before the folders are known', async () => {
    await boot({ calendar: false }, '#/mail/list', { assistant: true });
    fireEvent.click(await screen.findByRole('button', { name: t.assistant }));
    await waitFor(() => {
      expect(captured('assistantPanel')).toBeDefined();
    });
    const host = captured('assistantPanel')['host'] as Record<string, unknown>;
    expect(host['calendar']).toBeNull();
    await expect(fn(host, 'unread')()).resolves.toEqual([]);
    await expect(fn(host, 'addEvent')({})).rejects.toThrow('no calendar');
    await expect(fn(host, 'addTask')({})).rejects.toThrow('no calendar');
    await expect(fn(host, 'reschedule')({})).rejects.toThrow('no calendar');
  });

  it('sends the answer of the assistant as a reply to the last message of the conversation', async () => {
    await withActive({}, {});
    cleanup();
    hoisted.captured = {};
    hoisted.ready = makeReady();
    window.history.replaceState(null, '', '#/mail/list');
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" assistant />);
    await waitFor(() => {
      expect(captured('sidebar')).toBeDefined();
    });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never, ids: ['e1'], emails: { e1: summary('e1') as never }, active: 'e1' });
      await Promise.resolve();
    });
    await call(() => actions()['assistant']!([full()]));
    await call(() => fn(captured('assistantPanel'), 'onDraft')({ text: 'Odpowiedź' }));
    await waitFor(() => {
      expect(captured('compose')['seed']).toMatchObject({ replyTo: expect.anything(), draft: { text: 'Odpowiedź' } });
    });
  });
});

describe('place of the reading pane', () => {
  it('shows the list above the message when the pane is at the bottom', async () => {
    await withActive({}, { settings: { readingPane: 'bottom' } });
    expect(captured('list')).toBeDefined();
    expect(captured('reader')).toBeDefined();
  });

  it('shows the list and the message one after another when the pane is off', async () => {
    await boot({ settings: { readingPane: 'off' } });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never, ids: ['e1'], emails: { e1: summary('e1') as never }, active: 'e1' });
      await Promise.resolve();
    });
    expect(captured('list')).toBeDefined();
    expect(captured('reader')).toBeUndefined();
    cleanup();
    hoisted.captured = {};
    await withActive({}, { settings: { readingPane: 'off' } }, '#/mail/reader');
    expect(captured('reader')).toBeDefined();
    expect(captured('list')).toBeUndefined();
  });

  it('opens a message in the reader when the pane is off', async () => {
    await boot({ settings: { readingPane: 'off' } });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never, ids: ['e1'], emails: { e1: summary('e1') as never } });
      await Promise.resolve();
    });
    await call(() => fn(captured('list'), 'onOpen')('e1'));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/mail/reader');
    });
  });

  it('shows the notes of an account without a calendar', async () => {
    await boot({ calendar: false }, '#/notes');
    expect((captured('notes')['targets'] as { events: unknown[] }).events).toEqual([]);
    expect((captured('notes')['targets'] as { message: unknown }).message).toBeNull();
  });
});

describe('the composer of the app', () => {
  async function composing() {
    const ready = await boot();
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never });
      await Promise.resolve();
    });
    await call(() => fn(captured('sidebar'), 'onCompose')());
    await waitFor(() => {
      expect(captured('compose')).toBeDefined();
    });
    return ready;
  }

  it('keeps a message in the outbox with its own key and counts the outbox', async () => {
    const ready = await composing();
    ready.outbox.list.mockResolvedValue([{}, {}]);
    await call(() => fn(captured('compose'), 'queue')({ kind: 'send', fields: {} }));
    expect(ready.outbox.put).toHaveBeenCalledWith(expect.stringMatching(/^compose-/), 'send', { kind: 'send', fields: {} });
    expect(calls('setOutbox').at(-1)).toEqual(['setOutbox', 2]);
  });

  it('says what happened to a message: sent with a way to undo, queued, or taken back', async () => {
    await composing();
    const undo = vi.fn();
    await call(() => fn(captured('compose'), 'onSent')(undo));
    fireEvent.click(await screen.findByRole('button', { name: t.undo }));
    expect(undo).toHaveBeenCalled();
    await call(() => fn(captured('compose'), 'onSent')(undefined));
    expect(await screen.findByText(t.sent)).toBeTruthy();
    await call(() => fn(captured('compose'), 'onQueued')('send'));
    expect(await screen.findByText(t.queuedToSend)).toBeTruthy();
    await call(() => fn(captured('compose'), 'onQueued')('draft'));
    expect(await screen.findByText(t.draftSavedLocally)).toBeTruthy();
    await call(() => fn(captured('compose'), 'onUndone')());
    expect(await screen.findByText(t.undone)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    await waitFor(() => {
      expect(screen.queryByText(t.undone)).toBeNull();
    });
  });

  it('suggests addresses from the contacts of the app, as "name <address>" or the address alone', async () => {
    await composing();
    const suggest = captured('compose')['suggest'] as (text: string) => Promise<string[]>;
    await expect(suggest('an')).resolves.toEqual(['Anna <anna@example.com>', 'b@example.com']);
  });

  it('suggests addresses from the server contacts when the app keeps no copy', async () => {
    await boot({ people: false });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never });
      await Promise.resolve();
    });
    await call(() => fn(captured('sidebar'), 'onCompose')());
    await waitFor(() => {
      expect(typeof captured('compose')['suggest']).toBe('function');
    });
    await expect(fn(captured('compose'), 'suggest')('an')).resolves.toEqual(['Anna <anna@example.com>']);
    cleanup();
    hoisted.captured = {};
    await boot({ people: false, contacts: false });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never });
      await Promise.resolve();
    });
    await call(() => fn(captured('sidebar'), 'onCompose')());
    await waitFor(() => {
      expect(captured('compose')).toBeDefined();
    });
    expect(captured('compose')['suggest']).toBeUndefined();
  });

  it('builds the links of the downloads and the context of the assistant', async () => {
    await composing();
    const props = captured('compose');
    expect((props['blobUrl'] as Fn)('b 1', 'plan 1.pdf', 'application/pdf')).toBe(
      '/bff/jmap/download/acc/b%201/plan%201.pdf?accept=application%2Fpdf',
    );
    expect(props['assistantContext']).toEqual([]);
    await call(() => fn(props, 'templates')());
    await call(() => fn(props, 'identities')());
    await call(() => fn(props, 'uploadBlob')(new Blob(['x']), 'a.txt'));
  });

  it('protects a message with the keys of this browser and adds the key header of the sender', async () => {
    await composing();
    const encryption = captured('compose')['crypto'] as { autocrypt: Fn };
    await call(() => fn(captured('compose'), 'identities')());
    await expect(encryption.autocrypt('i1')).resolves.toBe('key:jan@example.com');
    await expect(encryption.autocrypt('missing')).resolves.toBeNull();
  });
});

describe('keyboard', () => {
  async function ready() {
    await withActive({ selected: new Set(['e1']) });
  }
  const press = (...keys: string[]) => {
    for (const key of keys) fireEvent.keyDown(document.body, { key });
  };

  it('runs the actions on the open message', async () => {
    await ready();
    press('!', 'b', 'a', 'f', 'r', 'I', 'U', 'o', 'x', 'p');
    fireEvent.keyDown(document.body, { key: 'I', shiftKey: true });
    fireEvent.keyDown(document.body, { key: 'U', shiftKey: true });
    fireEvent.keyDown(document.body, { key: 'a', ctrlKey: true });
    await waitFor(() => {
      expect(controller.calls.map(([name]) => name)).toEqual(
        expect.arrayContaining(['moveToRole', 'snooze', 'setKeyword', 'selectAll', 'select', 'open']),
      );
    });
    await waitFor(() => {
      expect(captured('compose')).toBeDefined();
    });
    expect(calls('moveToRole')).toContainEqual(['moveToRole', 'junk']);
  });

  it('goes to the folders and the modules', async () => {
    await ready();
    for (const keys of [['g', 'i'], ['g', 'd'], ['g', 't'], ['g', 'a'], ['g', '#']]) press(...keys);
    expect(calls('openMailbox').map(([, id]) => id)).toEqual(['i', 'd', 's', 'a', 't']);
    for (const [keys, hash] of [
      [['g', 'c'], '#/calendar'],
      [['g', 'z'], '#/tasks'],
      [['g', 'k'], '#/contacts'],
      [['g', 'n'], '#/notes'],
      [['g', 's'], '#/settings/appearance'],
      [['g', 'm'], '#/mail/list'],
    ] as const) {
      press(...keys);
      await waitFor(() => {
        expect(window.location.hash).toBe(hash);
      });
    }
  });

  it('shows the list of shortcuts and closes it', async () => {
    await ready();
    press('?');
    await waitFor(() => {
      expect(captured('help')).toBeDefined();
    });
    await call(() => fn(captured('help'), 'onClose')());
  });

  it('does nothing for a folder the mailbox does not have', async () => {
    await boot();
    controller.set({ mailboxes: [mailbox('i', 'inbox', 'Odebrane')] as never });
    press('g', 'a');
    expect(calls('openMailbox')).toEqual([]);
  });

  it('does nothing before the mailbox is connected', async () => {
    hoisted.openPending = true;
    window.history.replaceState(null, '', '#/mail/list');
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await screen.findByText(t.loading);
    press('c', 'j', 'o', 'e');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(controller.calls).toEqual([]);
  });

  it('does not open a reply or a forward of a message the server no longer has', async () => {
    const ready = await withActive();
    ready.reader.email.mockResolvedValue({ value: null as never });
    press('r', 'a', 'f');
    await Promise.resolve();
    await Promise.resolve();
    expect(captured('compose')).toBeUndefined();
    expect(ready.reader.email).toHaveBeenCalledTimes(3);
  });

  it('adds the open message to the selection and takes it out again', async () => {
    await withActive();
    press('x');
    expect(calls('select').at(-1)![1]).toEqual(new Set(['e1']));
    await act(async () => {
      controller.set({ selected: new Set(['e1']) });
      await Promise.resolve();
    });
    press('x');
    expect(calls('select').at(-1)![1]).toEqual(new Set());
  });

  it('does nothing without an open message', async () => {
    await boot();
    press('r', 'f', 'o', 'x');
    expect(calls('open')).toEqual([]);
    expect(captured('compose')).toBeUndefined();
  });
});

describe('connection and notifications', () => {
  it('shows that connecting failed when the account cannot be opened', async () => {
    hoisted.openFails = true;
    window.history.replaceState(null, '', '#/mail/list');
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await waitFor(() => {
      expect(screen.getByText(t.connectFailed)).toBeTruthy();
    });
  });

  it('announces new mail, and shows a notification of the system while the tab is hidden', async () => {
    const notify = vi.fn();
    hoisted.notifier = notify;
    await boot();
    await call(() => fn(captured('sessions'), 'onMail')());
    expect(notify).not.toHaveBeenCalled();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    await call(() => fn(captured('sessions'), 'onMail')());
    expect(notify).toHaveBeenCalledWith('Nexus Mail', t.newMailNotification);
    hidden.mockRestore();
    await call(() => fn(captured('sessions'), 'onCollaboration')());
    const ready = hoisted.ready as ReturnType<typeof makeReady>;
    await waitFor(() => {
      expect(ready.collaboration.planner?.sync.mock.calls.length).toBeGreaterThan(1);
    });
  });

  it('shows the result of connecting an external account from the address of the page', async () => {
    window.history.replaceState(null, '', '/?external=added#/mail/list');
    await boot();
    expect(await screen.findByText(t.externalAdded)).toBeTruthy();
    await waitFor(() => {
      expect(captured('unified')).toBeDefined();
    });
    cleanup();
    hoisted.captured = {};
    window.history.replaceState(null, '', '/?external=cancelled#/mail/list');
    await boot();
    expect(await screen.findByText(t.externalCancelled)).toBeTruthy();
    cleanup();
    hoisted.captured = {};
    window.history.replaceState(null, '', '/?external=weird#/mail/list');
    await boot();
    expect(await screen.findByText(t.externalFailed)).toBeTruthy();
    window.history.replaceState(null, '', '/');
  });

  it('renews the notifications when they are allowed, and says when the browser refuses', async () => {
    hoisted.push = {};
    vi.stubGlobal('Notification', { permission: 'granted' });
    hoisted.enable.mockResolvedValueOnce('enabled');
    await boot({}, '#/settings/notifications');
    await waitFor(() => {
      expect((captured('settings')['context'] as { notifications: { state: unknown } }).notifications.state).toBe('enabled');
    });
    cleanup();
    hoisted.captured = {};
    hoisted.enable.mockRejectedValueOnce(new Error('x'));
    await boot({}, '#/settings/notifications');
    await waitFor(() => {
      expect((captured('settings')['context'] as { notifications: { state: unknown } }).notifications.state).toBe('unsupported');
    });
    vi.unstubAllGlobals();
    vi.stubGlobal('indexedDB', {});
  });

  it('sends the outbox when the app starts, tells how many messages were delivered and refreshes the list', async () => {
    hoisted.ready = makeReady();
    const ready = hoisted.ready as ReturnType<typeof makeReady>;
    ready.outbox.flush.mockResolvedValue({ delivered: [{}, {}], failed: [], offline: false });
    window.history.replaceState(null, '', '#/mail/list');
    render(<MailApp email="jan@example.com" name="Jan" locale="pl" />);
    await waitFor(() => {
      expect(captured('sidebar')).toBeDefined();
    });
    await act(async () => {
      controller.set({ mailboxes: mailboxes as never, online: true });
      await Promise.resolve();
    });
    expect(await screen.findByText(t.outboxDelivered.replace('{count}', '2'))).toBeTruthy();
    expect(calls('refresh')).toHaveLength(1);
  });

  it('wakes snoozed messages every minute while the tab is visible and online', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await boot();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(calls('wakeSnoozed').length).toBeGreaterThan(0);
  });

  it('shows the reminders of the calendar as a message and a notification of the system', async () => {
    vi.stubGlobal('Notification', Object.assign(vi.fn(), { permission: 'granted' }));
    await boot();
    await waitFor(() => {
      expect(hoisted.reminders.length).toBeGreaterThan(0);
    });
    const scheduler = hoisted.reminders[0]!.options;
    expect((scheduler['events'] as Fn)()).toHaveLength(4);
    expect((scheduler['ready'] as Fn)()).toBe(true);
    expect((scheduler['zone'] as Fn)()).toBeTruthy();
    const subjectAt = new Date('2026-12-01T08:30:00Z');
    await call(() => fn(scheduler, 'notify')({ title: 'Spotkanie', subjectAt, location: 'Sala 2' }));
    expect(await screen.findByText(/Spotkanie · /)).toBeTruthy();
    expect(Notification).toHaveBeenCalledWith('Spotkanie', { body: expect.stringContaining('Sala 2') });
    await call(() => fn(scheduler, 'notify')({ title: 'Bez miejsca', subjectAt }));
    expect(Notification).toHaveBeenLastCalledWith('Bez miejsca', { body: expect.not.stringContaining('·') });
    vi.stubGlobal('Notification', Object.assign(vi.fn(), { permission: 'denied' }));
    await call(() => fn(scheduler, 'notify')({ title: 'Cicho', subjectAt }));
    expect(Notification).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    vi.stubGlobal('indexedDB', {});
  });

  it('stops the reminders when the app closes', async () => {
    await boot();
    cleanup();
    expect(hoisted.reminders[0]!.stop).toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
