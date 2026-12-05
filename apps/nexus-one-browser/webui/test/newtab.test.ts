// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/newtab.test.ts
// Responsibility:   Implements newtab.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  changedLabel,
  collectionSummary,
  defineNewTabApp,
  fileBadge,
  greetingKey,
  tileColour,
  type NexusNewTabApp,
} from '../src/pages/newtab/newtab-app.js';
import {
  button,
  click,
  FakeBridge,
  install,
  json,
  mount,
  nexusApi,
  nexusEvents,
  settle,
  textOf,
  until,
} from './support.js';

defineNewTabApp();

let bridge: FakeBridge;
let requests: { url: string; body: unknown; headers: Headers }[];
/** Requests to the Nexus file API (recent files, file search), kept apart from the chat. */
let cloudRequests: URL[];
/** JSON bodies of POST requests to the file API, by path. */
let cloudPosts: Record<string, unknown>;
let cloud: (url: URL) => Response;
/** The Nexus calendar (`/api/nexus-one/calendar/next`); refused by default (no scope). */
let calendar: () => Response;

function page(
  handler: (url: string, init: RequestInit) => Response | Promise<Response> = () => json({}),
) {
  const element = mount<NexusNewTabApp>('nexus-newtab-app');
  element.fetchImpl = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const request = new Request(input, init);
    if (request.url.includes('/api/cloud/')) {
      cloudRequests.push(new URL(request.url));
      if (request.method === 'POST') {
        const text = await request.clone().text();
        cloudPosts[new URL(request.url).pathname] = text ? JSON.parse(text) : undefined;
      }
      return cloud(new URL(request.url));
    }
    if (request.url.includes('/api/nexus-one/calendar/')) return calendar();
    const text = request.method === 'POST' ? await request.clone().text() : '';
    requests.push({
      url: request.url,
      body: text ? JSON.parse(text) : undefined,
      headers: request.headers,
    });
    return handler(request.url, { ...init, signal: request.signal });
  }) as typeof fetch;
  return element;
}

const FILE = {
  path: '/Docs/plan.pdf',
  name: 'plan.pdf',
  type: 'file',
  size: 2048,
  modified: '2026-09-30T10:00:00Z',
  mime: 'application/pdf',
  shared_link: false,
};

beforeEach(() => {
  bridge = install();
  requests = [];
  cloudRequests = [];
  cloudPosts = {};
  cloud = () => json({ path: '/', folder: null, entries: [] });
  calendar = () => json({ detail: 'Brak wymaganego zakresu.' }, 403);
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('new tab page', () => {
  it('shows the mark, greeting, shortcuts, collections and workspaces', async () => {
    bridge.sites = [
      { title: 'Example', url: 'https://www.example.com/' },
      { title: '', url: 'https://kids.example/path' },
      { title: 'Broken', url: 'not a url' },
    ];
    bridge.workspaces = [
      {
        id: 'w1',
        name: 'Work',
        updatedAt: '',
        tabs: [{ url: 'https://a.example/', title: 'A', pinned: false }],
      },
    ];
    bridge.collections = [
      {
        id: 'c1',
        name: 'Travel',
        items: [
          { id: 'i', kind: 'page', title: 'x', url: 'https://x.example/', text: '', createdAt: '' },
        ],
      },
      { id: 'c2', name: 'Empty', items: [] },
    ];
    const element = page();
    element.now = () => new Date(2026, 9, 1, 9, 0);
    await until(() => textOf(element).includes('Example'));
    expect(element.querySelector('.brand-mark .brand-mark__satellite')).not.toBeNull();
    expect(textOf(element)).toContain('Good morning');
    expect(textOf(element)).toContain('kids.example');
    expect(element.querySelector('.shortcut__icon')?.textContent?.trim()).toBe('E');
    expect(textOf(element)).toContain('Travel');
    expect(textOf(element)).toContain('Tabs: 1 · synced');
    expect(textOf(element)).not.toContain('Empty');
    click(element.querySelector<HTMLElement>('.shortcut')!);
    expect(bridge.opened).toEqual(['https://www.example.com/']);
    click(element.querySelector<HTMLElement>('.card__row--action')!);
    await until(() => bridge.openedWorkspaces.length === 1);
    expect(bridge.openedWorkspaces).toEqual(['w1']);
  });

  it('adds and removes own shortcuts before the most visited sites', async () => {
    bridge.sites = [
      { title: 'Example', url: 'https://www.example.com/' },
      { title: 'Mail', url: 'https://mail.example/' },
    ];
    bridge.shortcuts = [{ title: 'Mail', url: 'https://mail.example/' }];
    const element = page();
    await until(() => textOf(element).includes('Example'));
    const titles = () =>
      [...element.querySelectorAll('.shortcut-tile .shortcut__title')].map((e) => textOf(e).trim());
    expect(titles()).toEqual(['Mail', 'Example']);
    click(element.querySelector<HTMLElement>('.shortcut--add')!);
    await settle(element);
    const form = element.querySelector<HTMLFormElement>('.shortcut-form')!;
    form.querySelector<HTMLInputElement>('[name=title]')!.value = 'Kalendarz';
    form.querySelector<HTMLInputElement>('[name=url]')!.value = 'calendar.example';
    form.requestSubmit();
    await until(() => titles().includes('Kalendarz'));
    expect(bridge.addShortcut).toHaveBeenCalledWith('Kalendarz', 'https://calendar.example');
    expect(element.querySelector('.shortcut-form')).toBeNull();
    // A refused address keeps the form open with an explanation.
    click(element.querySelector<HTMLElement>('.shortcut--add')!);
    await settle(element);
    const again = element.querySelector<HTMLFormElement>('.shortcut-form')!;
    again.querySelector<HTMLInputElement>('[name=url]')!.value = 'ftp://files.example';
    again.requestSubmit();
    await until(() => element.querySelector('.shortcut-form__error') !== null);
    click(button(element, 'Close'));
    await settle(element);
    expect(element.querySelector('.shortcut-form')).toBeNull();
    click(element.querySelector<HTMLElement>('[aria-label="Remove shortcut Mail"]')!);
    await until(() => !bridge.shortcuts.some((s) => s.url === 'https://mail.example/'));
    await settle(element);
    expect(titles()).toEqual(['Kalendarz', 'Example', 'Mail']);
  });

  it('opens modules from the card headers and saves the window as a workspace', async () => {
    bridge.workspaces = [{ id: 'w1', name: 'Work', updatedAt: '', tabs: [] }];
    bridge.collections = [
      {
        id: 'c1',
        name: 'Travel',
        items: [
          { id: 'i', kind: 'page', title: 'x', url: 'https://x.example/', text: '', createdAt: '' },
        ],
      },
    ];
    cloud = () => json({ path: '/', folder: null, entries: [FILE] });
    calendar = () =>
      json({
        wydarzenia: [
          {
            tytul: 'Spotkanie',
            poczatek: '2026-10-01T14:00:00+02:00',
            koniec: '2026-10-01T15:00:00+02:00',
            miejsce: null,
          },
        ],
        pozostale_dzis: 0,
      });
    const element = page();
    element.now = () => new Date(2026, 9, 1, 11, 5);
    await until(() => element.querySelectorAll('.card__link').length === 4);
    const link = (heading: string) =>
      element.querySelector<HTMLElement>(`#${heading} + .card__link`)!;
    click(link('newtab-calendar'));
    click(link('newtab-recent'));
    click(link('newtab-collections'));
    await until(() => bridge.panels.length === 2);
    expect(bridge.opened).toEqual(['https://nexus.test/m/kalendarz']);
    expect(bridge.panels).toEqual(['cloud', 'collections']);
    expect(textOf(link('newtab-workspaces')).trim()).toBe('New');
    click(link('newtab-workspaces'));
    await until(() => element.workspaces?.length === 2);
    expect(bridge.saveWorkspace).toHaveBeenCalledWith(expect.stringMatching(/^Tabs of /));
    expect(textOf(element)).toContain('Tabs of');
  });

  it('holds incognito conversations and deletes them when a new one starts', async () => {
    const element = page(nexusApi([['Hi'], ['Again']]));
    await until(() => element.config !== undefined);
    click(button(element, 'Incognito'));
    await settle(element);
    expect(element.incognito).toBe(true);
    element.draft = 'Hi';
    await element.submit();
    await settle(element);
    expect(requests[0]!.body).toEqual({ incognito: true });
    expect(textOf(element)).toContain('Hi');
    click(button(element, 'New conversation'));
    await until(() => requests.some((r) => r.url.endsWith('/api/conversations/c-1')));
    click(button(element, 'Incognito'));
    await settle(element);
    expect(element.incognito).toBe(false);
    element.setIncognito(false);
    expect(element.incognito).toBe(false);
  });

  it('always keeps conversations of an incognito window out of the history', async () => {
    bridge.config = { ...bridge.config, incognito: true };
    const element = page(nexusApi([['Hi']]));
    await until(() => element.config !== undefined);
    await settle(element);
    expect(element.incognito).toBe(true);
    expect(button(element, 'Incognito').hasAttribute('disabled')).toBe(true);
    element.setIncognito(false);
    expect(element.incognito).toBe(true);
    element.draft = 'Hi';
    await element.submit();
    expect(requests[0]!.body).toEqual({ incognito: true });
    element.remove();
    await until(() => requests.some((r) => r.url.endsWith('/api/conversations/c-1')));
  });

  it('asks Nexus inline with the account token and keeps the conversation', async () => {
    const element = page(nexusApi([['Go to ', '**Kraków**.'], ['Zakopane.']]));
    await until(() => element.config !== undefined);
    await element.submit();
    expect(requests).toHaveLength(0);
    element.draft = 'Where should we go?';
    await element.submit(new Event('submit'));
    await settle(element);
    expect(textOf(element)).toContain('Where should we go?');
    expect(element.querySelector('.bubble--assistant strong')?.textContent).toBe('Kraków');
    expect(requests.map((r) => r.url)).toEqual([
      'https://nexus.test/api/conversations',
      'https://nexus.test/api/conversations/c-1/messages',
      'https://nexus.test/api/runs/r-1/events',
    ]);
    // The calendar card asks for a Nexus API token too, so the number varies.
    expect(requests[1]!.headers.get('authorization')).toMatch(/^Bearer assistant-token-\d+$/);
    expect(requests[1]!.body).toEqual({ text: 'Where should we go?' });
    const field = element.querySelector<HTMLTextAreaElement>('.composer__input')!;
    field.value = 'And in winter?';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }),
    );
    expect(requests).toHaveLength(3);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await until(() => textOf(element).includes('Zakopane.'));
    // The second question goes to the same conversation.
    expect(requests.map((r) => r.url.split('/api/')[1])).toEqual([
      'conversations',
      'conversations/c-1/messages',
      'runs/r-1/events',
      'conversations/c-1/messages',
      'runs/r-2/events',
    ]);
  });

  it('collapses, expands and restarts the conversation', async () => {
    bridge.layout = { ...bridge.layout, conversationCollapsed: true };
    const element = page(nexusApi([['Hi'], ['Again']]));
    await until(() => element.config !== undefined);
    expect(element.collapsed).toBe(true);
    element.draft = 'Hello';
    await element.submit();
    await settle(element);
    expect(element.collapsed).toBe(false);
    expect(element.querySelector('.thread')).not.toBeNull();
    click(button(element, 'Collapse conversation'));
    await settle(element);
    expect(bridge.layout.conversationCollapsed).toBe(true);
    expect(element.querySelector('.thread')).toBeNull();
    click(button(element, 'Show conversation (2)'));
    await settle(element);
    expect(bridge.layout.conversationCollapsed).toBe(false);
    click(button(element, 'New conversation'));
    await settle(element);
    expect(element.turns).toEqual([]);
    element.draft = 'Again';
    await element.submit();
    // A new conversation is created for the next question.
    expect(requests.filter((r) => r.url.endsWith('/api/conversations'))).toHaveLength(2);
  });

  it('stops an answer and reports Nexus errors with the plans page', async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    const element = page(
      nexusApi([
        (init) => nexusEvents(['Partial'], undefined, hold, init.signal ?? undefined),
        () => nexusEvents([], ['run.failed', { error: 'model down' }]),
      ]),
    );
    await until(() => element.config !== undefined);
    element.draft = 'Hi';
    const running = element.submit();
    await until(() => textOf(element).includes('Partial'));
    click(button(element, 'Stop'));
    await running;
    await settle(element);
    expect(textOf(element)).toContain('Stopped.');
    release();
    element.draft = 'Again';
    await element.submit();
    await settle(element);
    expect(textOf(element)).toContain('The model could not answer');

    document.body.replaceChildren();
    const unpaid = page(() =>
      json(
        { kod: 'wymagana_usluga_nexus', komunikat: 'Plan', zakup_url: 'https://nexus.test/plans' },
        402,
      ),
    );
    await until(() => unpaid.config !== undefined);
    unpaid.draft = 'Hi';
    await unpaid.submit();
    await settle(unpaid);
    expect(textOf(unpaid)).toContain('part of Nexus plans');
    click(button(unpaid, 'See plans'));
    expect(bridge.opened).toEqual(['https://nexus.test/plans']);
  });

  it('asks signed-out users to sign in before sending to the assistant', async () => {
    bridge.config = { ...bridge.config, signedIn: false };
    const element = page();
    await until(() => element.config !== undefined);
    element.draft = 'Hello';
    await element.submit();
    await settle(element);
    expect(requests).toHaveLength(0);
    expect(textOf(element)).toContain('Sign in to your Nexus account');
    click(button(element, 'Sign in'));
    expect(bridge.startSignIn).toHaveBeenCalled();
    // The sign-in finishes in another tab; the page picks it up without a reload.
    bridge.config = { ...bridge.config, signedIn: true };
    bridge.accountChanged();
    await until(() => element.config?.signedIn === true);
    expect(textOf(element)).not.toContain('Sign in to your Nexus account');
  });

  it('searches the web in search mode and fills suggestions in ask mode', async () => {
    const element = page();
    await until(() => element.sites !== undefined);
    click(button(element, 'Search the web'));
    await settle(element);
    expect(element.querySelector('.composer__chips')).toBeNull();
    element.draft = '  kraków  ';
    await element.submit();
    expect(bridge.searches).toEqual(['kraków']);
    expect(requests).toHaveLength(0);
    click(button(element, 'Ask Nexus'));
    await settle(element);
    click(button(element, 'Plan my day'));
    await settle(element);
    expect(element.mode).toBe('ask');
    expect(element.draft).toBe('Plan my day: ');
  });

  it('asks about the open tabs and finds Cloud files from the suggestions', async () => {
    const element = page(nexusApi([['Two pages about trains.']]));
    await until(() => element.config !== undefined);
    await settle(element);
    click(button(element, 'Summarize the open tabs'));
    await settle(element);
    expect(textOf(element)).toContain('No tab in this window shows a web page');
    expect(requests).toHaveLength(0);

    bridge.openTabs = [
      { title: 'PKP', url: 'https://pkp.example/', text: 'Trains' },
      { title: 'IC', url: 'https://ic.example/', text: 'More trains' },
    ];
    click(button(element, 'Compare the open pages'));
    await until(() => element.turns.at(-1)?.status === 'done');
    const message = requests.find((r) => r.url.endsWith('/messages'))!;
    expect(message.body).toEqual({
      text: 'Compare the open pages',
      kontekst_strony: {
        adres: 'https://pkp.example/',
        tytul: 'PKP · IC',
        tekst:
          '[1] PKP\nhttps://pkp.example/\n\nTrains\n\n---\n\n[2] IC\nhttps://ic.example/\n\nMore trains',
      },
    });
    expect(textOf(element)).toContain('Two pages about trains.');

    click(button(element, 'Find a file in Cloud'));
    await settle(element);
    expect(element.mode).toBe('files');
    expect(element.draft).toBe('');
  });

  it('asks signed-out users to sign in before reading the open tabs', async () => {
    bridge.config = { ...bridge.config, signedIn: false };
    bridge.openTabs = [{ title: 'PKP', url: 'https://pkp.example/', text: 'Trains' }];
    const element = page();
    await until(() => element.config !== undefined);
    await element.askAboutTabs('newtabSuggestTabs');
    expect(bridge.getOpenTabsContent).not.toHaveBeenCalled();
    expect(element.error).toBe('signedOut');
  });

  it('keeps working when a source fails', async () => {
    bridge.getServiceConfig.mockRejectedValueOnce(new Error('config'));
    bridge.topSites.mockRejectedValueOnce(new Error('top sites'));
    bridge.listWorkspaces.mockRejectedValueOnce(new Error('prefs'));
    bridge.listCollections.mockRejectedValueOnce(new Error('prefs'));
    bridge.getLayout.mockRejectedValueOnce(new Error('prefs'));
    const element = page();
    await until(() => element.sites !== undefined);
    expect(element.config).toBeUndefined();
    expect(element.sites).toEqual([]);
    expect(element.querySelector('.composer')).not.toBeNull();
    expect(element.querySelector('.cards')).toBeNull();
  });

  it('describes collections by what they hold', () => {
    const item = (kind: 'page' | 'note') => ({
      id: kind,
      kind,
      title: '',
      url: '',
      text: '',
      createdAt: '',
    });
    const collection = (items: ReturnType<typeof item>[]) =>
      ({ id: 'c', name: 'C', items }) as never;
    expect(collectionSummary(collection([item('page'), item('note'), item('page')]))).toBe(
      'pages, notes',
    );
    expect(collectionSummary(collection([item('note')]))).toBe('notes');
    expect(collectionSummary(collection([]))).toBe('Items: 0');
  });

  it('labels recent files by type and time of change', () => {
    expect(fileBadge('Budżet Q4.xlsx')).toEqual({ label: 'XLS', colour: '#13855F' });
    expect(fileBadge('Umowa.docx').label).toBe('DOC');
    expect(fileBadge('notes').label).toBe('·');
    expect(fileBadge('archive.tar.zst')).toEqual({ label: 'ZST', colour: '#56607A' });
    const now = new Date(2026, 9, 1, 12, 0);
    expect(changedLabel(new Date(2026, 9, 1, 9, 12).toISOString(), now)).toMatch(/^today, 0?9:12/);
    expect(changedLabel(new Date(2026, 8, 30, 23, 0).toISOString(), now)).toBe('yesterday');
    expect(changedLabel(null, now)).toBe('');
  });

  it('greets by time of day and colours tiles by host', () => {
    expect(greetingKey(8)).toBe('newtabGreetingMorning');
    expect(greetingKey(13)).toBe('newtabGreetingDay');
    expect(greetingKey(20)).toBe('newtabGreetingEvening');
    expect(tileColour('example.com')).toBe(tileColour('example.com'));
    expect(tileColour('example.com')).toMatch(/^#[0-9A-F]{6}$/);
  });
});

describe('new tab calendar', () => {
  it('shows the rest of today from the Nexus calendar', async () => {
    calendar = () =>
      json({
        wydarzenia: [
          {
            tytul: 'Spotkanie z zespołem',
            poczatek: '2026-10-01T14:00:00+02:00',
            koniec: '2026-10-01T15:00:00+02:00',
            miejsce: 'Sala 2',
          },
          {
            tytul: 'Telefon',
            poczatek: '2026-10-01T16:30:00+02:00',
            koniec: '2026-10-01T16:45:00+02:00',
            miejsce: null,
          },
        ],
        pozostale_dzis: 2,
      });
    const element = page();
    await until(() => textOf(element).includes('Today in your calendar'));
    const card = element.querySelector('#newtab-calendar')!.parentElement!;
    expect(textOf(card)).toContain('Spotkanie z zespołem');
    expect(textOf(card)).toContain('Sala 2');
    expect(textOf(card)).toContain('2 more today');
    click(card.querySelector<HTMLElement>('.card__row')!);
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened).toEqual(['https://nexus.test/m/kalendarz']);

    document.body.replaceChildren();
    calendar = () => json({ wydarzenia: [], pozostale_dzis: 0 });
    const empty = page();
    await until(() => empty.calendar !== undefined);
    await settle(empty);
    expect(textOf(empty)).not.toContain('Today in your calendar');
  });
});

describe('new tab question from the address bar', () => {
  it('asks Nexus the question passed as ?ask= once', async () => {
    // The page reads its query after the first data arrives.
    const element = page(nexusApi([['Słonecznie.']]));
    element.query = () => '?ask=%20Jaka%20jest%20pogoda%3F%20';
    let cleared = 0;
    element.clearQuery = () => void (cleared += 1);
    await until(() => textOf(element).includes('Słonecznie.'));
    expect(textOf(element)).toContain('Jaka jest pogoda?');
    expect(cleared).toBe(1);
  });
});

describe('new tab status', () => {
  it('shows Sync and Cloud storage of the account', async () => {
    cloud = (url) =>
      url.pathname === '/api/cloud/space'
        ? json({ used: 2048, available: 1024 * 1024 - 2048 })
        : json({ path: '/', folder: null, entries: [] });
    const element = page();
    await until(() => element.querySelector('.home__status') !== null);
    await until(() => textOf(element.querySelector('.home__status')!).includes('Cloud'));
    expect(textOf(element.querySelector('.home__status')!).trim()).toBe(
      'Sync: up to date · Cloud 2 KB / 1 MB',
    );

    document.body.replaceChildren();
    bridge.syncStatus = 'paused';
    cloud = () => json({ used: null, available: null });
    const paused = page();
    await until(() => paused.sync === 'paused');
    await settle(paused);
    expect(textOf(paused.querySelector('.home__status')!).trim()).toBe('Sync paused');

    document.body.replaceChildren();
    bridge.syncStatus = 'off';
    const off = page();
    await until(() => off.sync === 'off');
    await settle(off);
    expect(off.querySelector('.home__status')).toBeNull();
  });

  it('shows nothing about the account when signed out', async () => {
    bridge.config.signedIn = false;
    const element = page();
    await until(() => element.sites !== undefined);
    await settle(element);
    expect(element.sync).toBeUndefined();
    expect(element.querySelector('.home__status')).toBeNull();
    expect(bridge.getSyncStatus).not.toHaveBeenCalled();
  });
});

describe('new tab files', () => {
  it('shows recent Cloud files and downloads them', async () => {
    cloud = (url) =>
      url.pathname === '/api/cloud/download'
        ? new Response('pdf')
        : json({
            path: '/',
            folder: null,
            entries: [
              { ...FILE, path: '/old.txt', name: 'old.txt', modified: '2026-01-01T00:00:00Z' },
              { ...FILE, path: '/Docs', name: 'Docs', type: 'folder', size: null },
              { ...FILE, path: '/plan.pdf', modified: '2026-09-30T10:00:00Z' },
              { ...FILE, path: '/draft', name: 'draft', size: null, modified: null },
            ],
          });
    const element = page();
    element.now = () => new Date(2026, 9, 1, 12, 0);
    const saved: string[] = [];
    element.saveFile = (_blob, name) => void saved.push(name);
    await until(() => textOf(element).includes('Recent in Cloud'));
    const rows = [...element.querySelectorAll('#newtab-recent ~ .card__row')];
    expect(rows.map((row) => textOf(row).replace(/\s+/g, ' ').trim())).toEqual([
      'PDF plan.pdfyesterday',
      // The date follows the browser's locale: "1 January" (en-GB) or "January 1" (en-US).
      expect.stringMatching(/^TXT old\.txt(1 \S+|\S+ 1)$/),
    ]);
    expect(cloudRequests[0]!.searchParams.get('path')).toBe('/');
    click(rows[0] as HTMLElement);
    await until(() => saved.length === 1);
    expect(saved).toEqual(['plan.pdf']);
    expect(cloudRequests.at(-1)!.searchParams.get('path')).toBe('/plan.pdf');
  });

  it('searches the account files in "Search files" mode', async () => {
    cloud = (url) =>
      url.pathname === '/api/cloud/search'
        ? json(
            url.searchParams.get('q') === 'plan'
              ? [FILE, { ...FILE, path: '/Docs', name: 'Docs', type: 'folder' }]
              : [],
          )
        : url.pathname === '/api/cloud/download'
          ? json({ detail: 'gone' }, 404)
          : json({ path: '/', folder: null, entries: [] });
    const element = page();
    await until(() => element.config !== undefined);
    click(button(element, 'Search files'));
    await settle(element);
    const field = element.querySelector<HTMLTextAreaElement>('.composer__input')!;
    expect(field.placeholder).toBe('File or folder name');
    element.draft = ' plan ';
    await element.submit();
    await settle(element);
    expect(cloudRequests.at(-1)!.searchParams.get('q')).toBe('plan');
    expect(textOf(element.querySelector('.files')!)).toContain('/Docs/plan.pdf');
    expect(requests).toHaveLength(0);
    click(button(element, '📁 Docs /Docs'));
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened).toEqual(['https://nexus.test/m/cloud']);
    await element.openFile(FILE as never);
    await settle(element);
    expect(textOf(element)).toContain('Something went wrong');
    element.draft = 'nothing';
    await element.submit();
    await settle(element);
    expect(textOf(element)).toContain('No files match');

    cloud = () => json({ kod: 'wymagana_usluga_nexus', zakup_url: 'https://nexus.test/c' }, 402);
    element.draft = 'plan';
    await element.submit();
    await settle(element);
    expect(element.files).toBeUndefined();
    click(button(element, 'See plans'));
    expect(bridge.opened.at(-1)).toBe('https://nexus.test/c');
  });
});

describe('new tab attachments', () => {
  const files = (url: URL) => {
    if (url.pathname === '/api/cloud/search') {
      return url.searchParams.get('q') === 'nic'
        ? json([])
        : json([FILE, { ...FILE, path: '/Docs', name: 'Docs', type: 'folder' }]);
    }
    if (url.pathname === '/api/cloud/folder') return json({ detail: 'exists' }, 409);
    if (url.pathname === '/api/cloud/file') return json({});
    if (url.pathname === '/api/cloud/to-conversation')
      return json({ conversation_id: 'c-1', run_id: 'r-1' });
    return json({ path: '/', folder: null, entries: [] });
  };

  async function search(element: NexusNewTabApp, text: string) {
    const field = element.querySelector<HTMLInputElement>('.attach__search')!;
    field.value = text;
    field.dispatchEvent(new Event('input'));
    await settle(element);
  }

  it('sends Cloud files and files from the computer with the question', async () => {
    cloud = files;
    const element = page(nexusApi([['Gotowe.']]));
    await until(() => element.querySelector('.composer__attach') !== null);
    click(element.querySelector<HTMLElement>('.composer__attach')!);
    await settle(element);
    await search(element, 'plan');
    await until(() => element.querySelectorAll('.attach .files__row').length === 1);
    click(element.querySelector<HTMLElement>('.attach .files__row')!);
    click(element.querySelector<HTMLElement>('.attach .files__row')!);
    await element.attachFromComputer([new File(['hi'], 'notatka.txt')]);
    await settle(element);
    expect(
      cloudRequests.some((url) => url.searchParams.get('path') === '/Nexus One/notatka.txt'),
    ).toBe(true);
    expect(
      [...element.querySelectorAll('.attachments__item')].map((e) =>
        textOf(e).replace('×', '').trim(),
      ),
    ).toEqual(['plan.pdf', 'notatka.txt']);
    click(element.querySelector<HTMLElement>('[aria-label="Remove attachment notatka.txt"]')!);
    await settle(element);
    expect(element.attachments.map((entry) => entry.path)).toEqual(['/Docs/plan.pdf']);
    await search(element, '');
    expect(element.attachResults).toBeUndefined();
    await search(element, 'nic');
    expect(element.attachResults).toEqual([]);
    element.draft = 'Podsumuj';
    await element.submit();
    await until(() => textOf(element).includes('Gotowe.'));
    expect(cloudPosts['/api/cloud/to-conversation']).toEqual({
      paths: ['/Docs/plan.pdf'],
      text: 'Podsumuj',
      send: true,
    });
    expect(element.attachments).toEqual([]);
    expect(element.querySelector('.attach')).toBeNull();
  });

  it('keeps incognito files in the incognito conversation and reports failures', async () => {
    cloud = files;
    const element = page(nexusApi([['Tak.']]));
    await until(() => element.config !== undefined);
    element.setIncognito(true);
    element.attach(FILE as never);
    element.draft = 'Co to?';
    await element.submit();
    await until(() => textOf(element).includes('Tak.'));
    expect(requests[0]!.body).toEqual({ incognito: true });
    expect(cloudPosts['/api/cloud/to-conversation']).toMatchObject({ conversation_id: 'c-1' });

    cloud = () => json({ detail: 'down' }, 500);
    element.attaching = true;
    await settle(element);
    await search(element, 'plan');
    expect(element.error).toBeDefined();
    element.error = undefined;
    await element.attachFromComputer([new File(['x'], 'a.txt')]);
    expect(element.error).toBeDefined();
    expect(element.uploading).toBe(false);
  });
});

describe('new tab address handed over by a Nexus link', () => {
  it('opens a web address passed as ?open= once and ignores anything else', async () => {
    const element = page();
    element.query = () => '?open=https%3A%2F%2Fexample.com%2Fartykul';
    let cleared = 0;
    element.clearQuery = () => void (cleared += 1);
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened).toEqual(['https://example.com/artykul']);
    expect(cleared).toBe(1);

    document.body.replaceChildren();
    bridge.opened.length = 0;
    const refused = page();
    refused.query = () => '?open=javascript%3Aalert(1)';
    refused.clearQuery = () => void (cleared += 1);
    await until(() => refused.config !== undefined);
    await settle(refused);
    expect(bridge.opened).toEqual([]);
    expect(cleared).toBe(1);
  });

  it('keeps going when the browser refuses to open the address', async () => {
    bridge.openUrl.mockRejectedValueOnce(new Error('refused'));
    const element = page();
    element.query = () => '?open=https%3A%2F%2Fexample.com%2F';
    element.clearQuery = () => undefined;
    await until(() => element.config !== undefined);
    await settle(element);
    expect(textOf(element)).toContain('Nexus');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
