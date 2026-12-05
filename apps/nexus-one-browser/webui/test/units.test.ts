// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/units.test.ts
// Responsibility:   Implements units.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import axe from 'axe-core';
import { html, render } from 'lit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BridgeError, ChromeBridge } from '../src/browser-bridge.js';
import {
  formatBytes,
  language,
  loadBrowserStrings,
  setLanguage,
  setStrings,
  t,
} from '../src/i18n.js';
import { renderMarkdown } from '../src/markdown.js';
import { pageBridge, setPageBridge, startPage } from '../src/page.js';
import { NexusChat, NexusError, nexusError } from '../src/nexus-chat.js';
import { authorizedFetch, ServiceError } from '../src/services.js';
import { readSse } from '../src/sse.js';
import { englishStrings } from '../src/strings.generated.js';
import { canEdit } from '../src/nexus-cloud.js';
import { FakeBridge, json, nexusEvents } from './support.js';

afterEach(() => {
  setStrings({});
  document.body.replaceChildren();
});

describe('ChromeBridge', () => {
  it('passes answers to requests of others on to the previous handler', () => {
    const heard: string[] = [];
    const target = {
      cr: { webUIResponse: (id: string) => heard.push(id) },
      chrome: { send: () => undefined },
    } as unknown as typeof globalThis;
    new ChromeBridge(target);
    target.cr!.webUIResponse('test-1', true, null);
    expect(heard).toEqual(['test-1']);
  });

  it('sends requests with callback ids and resolves or rejects from cr.webUIResponse', async () => {
    const sent: unknown[][] = [];
    const target = {
      chrome: { send: (message: string, args: unknown[]) => sent.push([message, ...args]) },
    } as unknown as typeof globalThis;
    const bridge = new ChromeBridge(target);
    const config = bridge.getServiceConfig();
    const token = bridge.getAccessToken('cloud');
    expect(sent[1]).toEqual(['getAccessToken', 'getAccessToken_2', 'cloud']);

    target.cr!.webUIResponse('getServiceConfig_1', true, { signedIn: true });
    target.cr!.webUIResponse('getAccessToken_2', false, { code: 'signed_out', message: 'Sign in' });
    target.cr!.webUIResponse('unknown', true, null);
    await expect(config).resolves.toEqual({ signedIn: true });
    await expect(token).rejects.toMatchObject({
      name: 'BridgeError',
      code: 'signed_out',
      message: 'Sign in',
    });
    const heard: string[] = [];
    bridge.onAccountChanged(() => heard.push('a'));
    bridge.onAccountChanged(() => heard.push('b'));
    target.cr!.webUIListenerCallback!('account-changed');
    target.cr!.webUIListenerCallback!('other');
    expect(heard).toEqual(['a', 'b']);
    const failing = bridge.getActivePageContent();
    target.cr!.webUIResponse('getActivePageContent_3', false, undefined);
    await expect(failing).rejects.toMatchObject({ code: 'failed' });

    const calls = [
      bridge.openUrl('https://a.example'),
      bridge.startSignIn(),
      bridge.signOut(),
      bridge.getAccessToken('cloud', 'old'),
      bridge.listCollections(),
      bridge.createCollection('A'),
      bridge.addToCollection('c', { kind: 'note', title: 't', url: '', text: 'x' }),
      bridge.removeFromCollection('c', 'i'),
      bridge.deleteCollection('c'),
      bridge.getDarkVariant(),
      bridge.setDarkVariant('midnight'),
      bridge.queryHistory('x'),
      bridge.deleteHistoryUrl('https://a.example/'),
      bridge.listWorkspaces(),
      bridge.saveWorkspace('W'),
      bridge.openWorkspace('w'),
      bridge.renameWorkspace('w', 'X'),
      bridge.deleteWorkspace('w'),
      bridge.getProfileKind(),
      bridge.setProfileKind('family'),
      bridge.topSites(),
      bridge.search('x'),
      bridge.listDownloads(),
      bridge.readDownload('d'),
      bridge.getLayout(),
      bridge.setLayout({ railVisible: false }),
      bridge.getDefaultBrowser(),
      bridge.makeDefaultBrowser(),
      bridge.getProtection(),
      bridge.setProtection(false),
    ];
    expect(sent[6]).toEqual(['getAccessToken', 'getAccessToken_7', 'cloud', 'old']);
    expect(sent.slice(3).map((call) => call[0])).toEqual([
      'openUrl',
      'startSignIn',
      'signOut',
      'getAccessToken',
      'listCollections',
      'createCollection',
      'addToCollection',
      'removeFromCollection',
      'deleteCollection',
      'getDarkVariant',
      'setDarkVariant',
      'queryHistory',
      'deleteHistoryUrl',
      'listWorkspaces',
      'saveWorkspace',
      'openWorkspace',
      'renameWorkspace',
      'deleteWorkspace',
      'getProfileKind',
      'setProfileKind',
      'topSites',
      'search',
      'listDownloads',
      'readDownload',
      'getLayout',
      'setLayout',
      'getDefaultBrowser',
      'makeDefaultBrowser',
      'getProtection',
      'setProtection',
    ]);
    for (const call of sent.slice(3)) target.cr!.webUIResponse(call[1] as string, true, null);
    await Promise.all(calls);
  });

  it('fails outside the browser', async () => {
    const bridge = new ChromeBridge({} as typeof globalThis);
    await expect(bridge.getServiceConfig()).rejects.toBeInstanceOf(BridgeError);
  });
});

describe('strings', () => {
  it('formats placeholders and sizes', () => {
    setStrings({ cloudUsage: 'Zajęte $1 z $2' });
    expect(t('cloudUsage', '1 KB', '5 GB')).toBe('Zajęte 1 KB z 5 GB');
    expect(t('cloudUsage')).toBe('Zajęte $1 z $2');
    expect(t('loading')).toBe(englishStrings.loading);
    expect(formatBytes(1536, 'en')).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 ** 5, 'en')).toBe('5,120 TB');
  });

  it('loads the user language from loadTimeData', async () => {
    const imported: string[] = [];
    await loadBrowserStrings(async (url) => {
      imported.push(url);
      return {
        loadTimeData: {
          valueExists: (key: string) => key === 'loading' || key === 'language',
          getString: (key: string) => (key === 'language' ? 'pl' : 'Wczytywanie'),
        },
      };
    });
    expect(imported).toEqual(['chrome://resources/js/load_time_data.js', '/strings.m.js']);
    expect(t('loading')).toBe('Wczytywanie');
    expect(language()).toBe('pl');
    expect(document.documentElement.lang).toBe('pl');
    expect(t('retry')).toBe('Try again');
  });

  it('starts pages after the strings, even outside the browser', async () => {
    const define = vi.fn();
    await startPage(define);
    expect(define).toHaveBeenCalled();
    setStrings({ newtabTitle: 'Nowa karta' });
    await startPage(define, 'newtabTitle');
    expect(document.title).toBe('Nowa karta');
  });

  it('registers the Design System components before the page elements', async () => {
    const define = vi.fn(() => expect(customElements.get('nx-button')).toBeDefined());
    await startPage(define);
    expect(define).toHaveBeenCalled();
    expect(customElements.get('nx-text-field')).toBeDefined();
  });
});

describe('markdown', () => {
  it('renders Markdown without raw HTML, images or unsafe links', () => {
    const output = renderMarkdown(
      '# Title\n\n<script>alert(1)</script>\n\n[ok](https://a.example) [bad](javascript:alert(1)) ![x](https://img.example/a.png)',
    );
    expect(output).toContain('<h1>Title</h1>');
    expect(output).not.toContain('<script');
    expect(output).toContain(
      '<a href="https://a.example" target="_blank" rel="noopener noreferrer nofollow">ok</a>',
    );
    expect(output).not.toContain('javascript:');
    expect(output).not.toContain('<img');
  });
});

describe('services', () => {
  it('adds the token, retries once after 401 and maps transport failures', async () => {
    const bridge = new FakeBridge();
    const responses = [new Response(null, { status: 401 }), json({ ok: true })];
    const seen: string[] = [];
    const fetchImpl = (async (request: Request) => {
      seen.push(request.headers.get('authorization')!);
      return responses.shift()!;
    }) as unknown as typeof fetch;
    const response = await authorizedFetch(
      bridge,
      'cloud',
      fetchImpl,
    )('https://nexus.test/api/cloud/miejsce');
    expect(await response.json()).toEqual({ ok: true });
    expect(seen).toEqual(['Bearer cloud-token-1', 'Bearer cloud-token-2']);
    // The refused token goes back to the browser, which drops it.
    expect(bridge.getAccessToken.mock.calls.slice(0, 2)).toEqual([
      ['cloud', undefined],
      ['cloud', 'cloud-token-1'],
    ]);
    const offline = authorizedFetch(bridge, 'cloud', (async () => {
      throw new TypeError('down');
    }) as typeof fetch);
    await expect(offline('https://x')).rejects.toMatchObject({ code: 'network_error' });
    const aborted = authorizedFetch(bridge, 'cloud', (async () => {
      throw new DOMException('stop', 'AbortError');
    }) as typeof fetch);
    await expect(aborted('https://x')).rejects.toMatchObject({ name: 'AbortError' });
    bridge.getAccessToken.mockRejectedValueOnce(new BridgeError('signed_out', 'Sign in'));
    await expect(authorizedFetch(bridge, 'cloud', fetchImpl)('https://x')).rejects.toBeInstanceOf(
      BridgeError,
    );
    bridge.getAccessToken.mockRejectedValueOnce(new ServiceError('x', 1, 'y'));
    await expect(authorizedFetch(bridge, 'cloud', fetchImpl)('https://x')).rejects.toBeInstanceOf(
      ServiceError,
    );
  });

  it('reads server-sent events', async () => {
    const parts = [];
    const body = new Response(
      'retry: 2000\r\n\n: keepalive\nid: 7\nevent: text.delta\ndata: {"text":\ndata: "a"}\n\nlast',
    ).body!;
    for await (const message of readSse(body)) parts.push(message);
    expect(parts).toEqual([{ id: '7', event: 'text.delta', data: '{"text":\n"a"}' }]);
    const noBody = new Response('id\ndata\n').body!;
    const fields = [];
    for await (const message of readSse(noBody)) fields.push(message);
    expect(fields).toEqual([{ id: '', event: undefined, data: '' }]);
  });

  it('keeps incognito conversations out of the Nexus history', async () => {
    const seen: [string, string, unknown][] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      seen.push([init?.method ?? 'GET', url, init?.body]);
      if (url.endsWith('/api/conversations')) return json({ id: 'c-9' }, 201);
      if (url.endsWith('/messages')) return json({ run_id: 'r' }, 202);
      return nexusEvents(['ok']);
    }) as typeof fetch;
    const chat = new NexusChat(fetchImpl, 'https://n', true);
    const parts: string[] = [];
    for await (const part of chat.ask('x', new AbortController().signal)) parts.push(part);
    expect(parts).toEqual(['ok']);
    expect(seen[0]![2]).toBe('{"incognito":true}');
    await chat.discard();
    expect(seen.at(-1)!.slice(0, 2)).toEqual(['DELETE', 'https://n/api/conversations/c-9']);
    await chat.discard();
    const kept = new NexusChat(fetchImpl, 'https://n');
    kept.conversationId = 'k';
    await kept.discard();
    expect(seen.filter(([method]) => method === 'DELETE')).toHaveLength(1);
    const offline = new NexusChat(
      (async () => {
        throw new TypeError('offline');
      }) as typeof fetch,
      'https://n',
      true,
    );
    offline.conversationId = 'f';
    await offline.discard();
    expect(offline.conversationId).toBeUndefined();
    expect(canEdit({ id: '1', url: '', expires: null, has_password: false })).toBe(false);
    expect(canEdit({ id: '1', url: '', expires: null, has_password: false, edycja: true })).toBe(
      true,
    );
  });

  it('maps Nexus API errors', async () => {
    const plan = await nexusError(
      json({ kod: 'wymagana_usluga_nexus', komunikat: 'Plan', zakup_url: 'https://p' }, 402),
    );
    expect(plan).toBeInstanceOf(NexusError);
    expect(plan).toMatchObject({
      code: 'wymagana_usluga_nexus',
      status: 402,
      purchaseUrl: 'https://p',
    });
    expect(await nexusError(json({ detail: 'x' }, 401))).toMatchObject({ code: 'signed_out' });
    expect(await nexusError(json({ detail: 'Full' }, 402))).toMatchObject({
      code: 'plan_limit',
      message: 'Full',
    });
    expect(await nexusError(json({ detail: 'Busy' }, 409))).toMatchObject({
      code: 'assistant_busy',
    });
    expect(await nexusError(new Response('x', { status: 500, statusText: 'Boom' }))).toMatchObject({
      code: 'http_error',
      message: 'Boom',
    });
    const signal = new AbortController().signal;
    const noStream = new NexusChat(
      (async (input: RequestInfo | URL) =>
        String(input).endsWith('/events')
          ? new Response(null)
          : json(
              String(input).endsWith('/messages') ? { run_id: 'r' } : { id: 'c' },
            )) as typeof fetch,
      'https://n',
    );
    await expect(noStream.ask('x', signal)[Symbol.asyncIterator]().next()).rejects.toMatchObject({
      code: 'network_error',
    });
    const refused = new NexusChat(
      (async (input: RequestInfo | URL) =>
        String(input).endsWith('/events')
          ? json({ detail: 'gone' }, 404)
          : json(
              String(input).endsWith('/messages') ? { run_id: 'r' } : { id: 'c' },
            )) as typeof fetch,
      'https://n',
    );
    await expect(refused.ask('x', signal)[Symbol.asyncIterator]().next()).rejects.toMatchObject({
      status: 404,
    });
  });

  it('keeps one page bridge', () => {
    const bridge = new FakeBridge();
    setPageBridge(bridge);
    expect(pageBridge()).toBe(bridge);
  });
});

describe('accessibility', () => {
  it('has no serious or critical axe violations in the side panels', async () => {
    const { defineAssistantApp } = await import('../src/pages/assistant/assistant-app.js');
    const { defineCloudApp } = await import('../src/pages/cloud/cloud-app.js');
    const { defineCollectionsApp } = await import('../src/pages/collections/collections-app.js');
    defineAssistantApp();
    defineCloudApp();
    defineCollectionsApp();
    const bridge = new FakeBridge();
    bridge.config = { ...bridge.config, signedIn: false };
    setPageBridge(bridge);
    render(
      html`<main>
        <nexus-assistant-app></nexus-assistant-app>
        <nexus-cloud-app></nexus-cloud-app>
        <nexus-collections-app></nexus-collections-app>
        <nexus-collections-app mode="notes"></nexus-collections-app>
      </main>`,
      document.body,
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    const result = await axe.run(document.body, { resultTypes: ['violations'] });
    const serious = result.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    expect(
      serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    ).toEqual([]);
  });
});

describe('accessibility of full pages', () => {
  it.each([
    [
      'nexus-newtab-app',
      () => import('../src/pages/newtab/newtab-app.js').then((m) => m.defineNewTabApp()),
    ],
    [
      'nexus-welcome-app',
      () => import('../src/pages/welcome/welcome-app.js').then((m) => m.defineWelcomeApp()),
    ],
    [
      'nexus-settings-app',
      () => import('../src/pages/settings/settings-app.js').then((m) => m.defineSettingsApp()),
    ],
    [
      'nexus-history-app',
      () => import('../src/pages/history/history-app.js').then((m) => m.defineHistoryApp()),
    ],
  ])('%s has no serious or critical axe violations', async (tag, define) => {
    await define();
    const bridge = new FakeBridge();
    bridge.sites = [{ title: 'Example', url: 'https://example.com/' }];
    bridge.history = [
      { title: 'Page', url: 'https://a.example/', lastVisit: '2026-09-30T10:00:00.000Z' },
    ];
    setPageBridge(bridge);
    document.body.append(document.createElement(tag));
    await new Promise((resolve) => setTimeout(resolve, 100));
    const result = await axe.run(document.body, { resultTypes: ['violations'] });
    const serious = result.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    expect(
      serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    ).toEqual([]);
  });
});

describe('forms and controls', () => {
  it('submits forms and defines elements once', async () => {
    const { defineAssistantApp } = await import('../src/pages/assistant/assistant-app.js');
    const { defineCollectionsApp } = await import('../src/pages/collections/collections-app.js');
    const { defineElement } = await import('../src/page.js');
    defineAssistantApp();
    defineCollectionsApp();
    defineElement('nexus-assistant-app', class extends HTMLElement {});
    const bridge = new FakeBridge();
    setPageBridge(bridge);
    const assistant = document.createElement('nexus-assistant-app') as HTMLElement & {
      draft: string;
      send: () => Promise<void>;
      updateComplete: Promise<unknown>;
    };
    document.body.append(assistant);
    await new Promise((resolve) => setTimeout(resolve, 20));
    await assistant.updateComplete;
    const send = vi.spyOn(assistant, 'send').mockResolvedValue();
    assistant.draft = 'x';
    await assistant.updateComplete;
    assistant.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    assistant.querySelector<HTMLButtonElement>('.chat-input__send')!.click();
    expect(send).toHaveBeenCalledTimes(2);

    const collections = document.createElement('nexus-collections-app') as HTMLElement & {
      create: () => Promise<void>;
      updateComplete: Promise<unknown>;
    };
    document.body.append(collections);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const create = vi.spyOn(collections, 'create').mockResolvedValue();
    (collections as unknown as { newName: string }).newName = 'Work';
    await collections.updateComplete;
    collections.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    (collections.querySelector('form nx-button') as HTMLElement).click();
    expect(create).toHaveBeenCalledTimes(2);

    const notes = document.createElement('nexus-collections-app') as HTMLElement & {
      saveNote: () => Promise<void>;
      updateComplete: Promise<unknown>;
    };
    notes.setAttribute('mode', 'notes');
    document.body.append(notes);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const save = vi.spyOn(notes, 'saveNote').mockResolvedValue();
    (notes as unknown as { draft: string }).draft = 'Note';
    await notes.updateComplete;
    notes.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    (notes.querySelector('form nx-button') as HTMLElement).click();
    expect(save).toHaveBeenCalledTimes(2);
  });
});

describe('ChromeBridge requests of the warning page and documents', () => {
  it('sends the names the browser registers', async () => {
    const sent: unknown[][] = [];
    const target = {
      chrome: { send: (message: string, args: unknown[]) => sent.push([message, ...args]) },
    } as unknown as typeof globalThis;
    const bridge = new ChromeBridge(target);
    const calls = [
      bridge.leaveWarning(),
      bridge.proceedAnyway('https://a.example/'),
      bridge.reportMistake('https://a.example/'),
      bridge.getActivePageFile(),
    ];
    expect(sent.map((call) => call[0])).toEqual([
      'warningBack',
      'warningProceed',
      'warningReport',
      'getActivePageFile',
    ]);
    expect(sent[1]![2]).toBe('https://a.example/');
    for (const call of sent) target.cr!.webUIResponse(call[1] as string, true, null);
    await Promise.all(calls);
  });

  it('sets the language of the page, used for dates and names', () => {
    setLanguage('pl');
    expect(language()).toBe('pl');
    expect(document.documentElement.lang).toBe('pl');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
