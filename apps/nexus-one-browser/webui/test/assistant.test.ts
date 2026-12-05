// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/assistant.test.ts
// Responsibility:   Implements assistant.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@nexus/lit';
import {
  defineAssistantApp,
  type NexusAssistantApp,
} from '../src/pages/assistant/assistant-app.js';
import {
  button,
  click,
  FakeBridge,
  install,
  json,
  mount,
  settle,
  nexusApi,
  nexusEvents,
  textOf,
  until,
} from './support.js';

defineAssistantApp();

let bridge: FakeBridge;
let requests: { url: string; init: RequestInit; body: unknown; headers: Headers }[];

function app(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const element = mount<NexusAssistantApp>('nexus-assistant-app');
  element.fetchImpl = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const request = new Request(input, init);
    const text = request.method === 'POST' ? await request.clone().text() : '';
    requests.push({
      url: request.url,
      init,
      body: text ? JSON.parse(text) : undefined,
      headers: request.headers,
    });
    return handler(request.url, { ...init, signal: request.signal });
  }) as typeof fetch;
  return element;
}

const answer = (text: string[]) => nexusApi(Array.from({ length: 10 }, () => text));

beforeEach(() => {
  bridge = install();
  requests = [];
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('assistant panel', () => {
  it('switches to an incognito conversation and deletes it afterwards', async () => {
    const element = app(nexusApi([['One'], ['Two']]));
    await settle(element);
    const toggle = element.querySelector('nx-switch')!;
    toggle.dispatchEvent(
      new CustomEvent('nx-change', { detail: { checked: true }, bubbles: true }),
    );
    await settle(element);
    expect(textOf(element)).toContain('Not saved in your Nexus history');
    element.draft = 'Hi';
    await element.send();
    await settle(element);
    expect(requests[0]!.body).toEqual({ incognito: true });
    element.setIncognito(true);
    toggle.dispatchEvent(
      new CustomEvent('nx-change', { detail: { checked: false }, bubbles: true }),
    );
    await until(() => requests.some((r) => r.url.endsWith('/api/conversations/c-1')));
    expect(element.turns).toEqual([]);
    document.body.replaceChildren();
    bridge.config = { ...bridge.config, incognito: true };
    const forced = app(nexusApi([['One']]));
    await settle(forced);
    expect(forced.incognito).toBe(true);
    forced.setIncognito(false);
    expect(forced.incognito).toBe(true);
  });

  it('chats in a Nexus conversation with the account token', async () => {
    const element = app(answer(['Go to ', '**Kraków**.']));
    await settle(element);
    element.draft = 'Where should we go?';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain('Where should we go?');
    expect(element.querySelector('strong')?.textContent).toBe('Kraków');
    expect(requests[0]!.url).toBe('https://nexus.test/api/conversations');
    expect(requests[0]!.headers.get('authorization')).toBe('Bearer assistant-token-1');
    expect(requests[1]!.body).toEqual({ text: 'Where should we go?' });
    element.draft = 'And in winter?';
    await element.send();
    expect(requests[3]!.url).toBe('https://nexus.test/api/conversations/c-1/messages');
    expect(requests[3]!.body).toEqual({ text: 'And in winter?' });
    await element.send();
    expect(requests).toHaveLength(5);
  });

  it('sends page tasks with the active tab as page context only when asked', async () => {
    const element = app(answer(['- Kraków']));
    await settle(element);
    expect(bridge.getActivePageContent).not.toHaveBeenCalled();
    click(button(element, 'Summarise page'));
    await until(() => requests.length === 3);
    await settle(element);
    expect(requests[1]!.body).toEqual({
      text: 'Summarise page',
      kontekst_strony: {
        adres: 'https://example.com/trip',
        tytul: 'Trip report',
        tekst: 'We went to Kraków.',
      },
    });
    expect(textOf(element)).toContain('Trip report (current page)');
    click(button(element, 'Explain page'));
    await until(() => requests.length === 5);
    await settle(element);
    click(button(element, 'Translate page'));
    await until(() => requests.length === 7);
    const texts = requests
      .filter((r) => r.url.endsWith('/messages'))
      .map((r) => (r.body as { text: string }).text);
    expect(texts).toEqual(['Summarise page', 'Explain page', 'Translate page']);
  });

  it('stops a running answer, retries after 401 and reports service errors', async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    let messages = 0;
    const element = app((url, init) => {
      if (url.endsWith('/api/conversations')) return json({ id: 'c-1' }, 201);
      if (url.endsWith('/messages')) {
        messages += 1;
        if (messages === 1) return new Response(null, { status: 401 });
        if (messages === 3)
          return json({ kod: 'brak_kredytow', zakup_url: 'https://nexus.test/plans' }, 402);
        if (messages === 4) return json({ detail: 'Busy' }, 409);
        if (messages === 5) throw new TypeError('offline');
        return json({ run_id: `r-${messages}` }, 202);
      }
      if (url.endsWith('/r-2/events'))
        return nexusEvents(['Partial'], undefined, hold, init.signal ?? undefined);
      return nexusEvents([], ['run.failed', { error: 'x' }]);
    });
    await settle(element);
    element.draft = 'Hi';
    const running = element.send();
    await until(() => textOf(element).includes('Partial'));
    // Conversation, the refused message, its retry with a fresh token, the events.
    expect(bridge.getAccessToken).toHaveBeenCalledTimes(4);
    click(button(element, 'Stop'));
    await running;
    await settle(element);
    expect(textOf(element)).toContain('Stopped.');
    release();
    element.draft = 'Again';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain("You have used this period's credits.");
    click(button(element, 'See plans'));
    expect(bridge.opened).toEqual(['https://nexus.test/plans']);
    element.draft = 'Again';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain('busy right now');
    element.draft = 'Again';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain('Cannot reach Nexus services');
  });

  it('saves answers as notes', async () => {
    const element = app(answer(['# Plan\nVisit Kraków']));
    await settle(element);
    element.draft = 'Plan a trip';
    await element.send();
    await settle(element);
    click(button(element, 'Save as note'));
    await until(() => bridge.addToCollection.mock.calls.length === 1);
    await settle(element);
    expect(bridge.collections[0]).toMatchObject({
      name: 'Notes',
      items: [{ kind: 'note', title: 'Plan', text: '# Plan\nVisit Kraków' }],
    });
    expect(textOf(element)).toContain('Saved to Notes');
    await element.saveNote('Second');
    expect(bridge.createCollection).toHaveBeenCalledTimes(1);
    bridge.failCollections = true;
    await element.saveNote('Third');
    await settle(element);
    expect(textOf(element)).toContain('Something went wrong');
  });

  it('asks signed-out users to sign in and handles a missing page or configuration', async () => {
    bridge.config = { ...bridge.config, signedIn: false };
    const element = app(answer([]));
    await settle(element);
    click(button(element, 'Sign in'));
    expect(bridge.signIns).toBe(1);
    expect(textOf(element)).not.toContain('Summarise page');
    bridge.config = { ...bridge.config, signedIn: true };
    bridge.accountChanged();
    await until(() => textOf(element).includes('Summarise page'));

    document.body.replaceChildren();
    bridge.getActivePageContent.mockRejectedValueOnce(
      Object.assign(new Error('Sign in'), { name: 'BridgeError', code: 'signed_out' }),
    );
    bridge.config = { ...bridge.config, signedIn: true };
    const second = app(answer([]));
    await settle(second);
    await second.pageTask('summarize');
    await settle(second);
    expect(textOf(second)).toContain('Sign in to your Nexus account');
    bridge.getActivePageContent.mockRejectedValueOnce(new Error('no tab'));
    await second.pageTask('summarize');
    await settle(second);
    expect(textOf(second)).toContain('Something went wrong');
    bridge.getActivePageContent.mockRejectedValueOnce(
      Object.assign(new Error('Too large'), { name: 'BridgeError', code: 'file_too_large' }),
    );
    await second.pageTask('summarize');
    await settle(second);
    expect(textOf(second)).toContain('larger than 20 MB');

    document.body.replaceChildren();
    bridge.getServiceConfig.mockRejectedValueOnce(new Error('bridge'));
    const broken = app(answer([]));
    await settle(broken);
    expect(textOf(broken)).toContain('Something went wrong');
  });

  it('sends with Enter and adds a line with Shift+Enter', async () => {
    const element = app(answer(['ok']));
    await settle(element);
    element.draft = 'Hello';
    await settle(element);
    const field = element.querySelector<HTMLTextAreaElement>('.chat-input__field')!;
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }),
    );
    expect(requests).toHaveLength(0);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await until(() => requests.length === 3);
    field.value = 'typed';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    expect(element.draft).toBe('typed');
    vi.restoreAllMocks();
  });
});

describe('assistant history', () => {
  const past = [
    { id: 'old', title: 'Plan wyjazdu', updated_at: '2026-09-30T10:00:00Z', zrodlo: '' },
    { id: 'new', title: '', updated_at: '2026-10-01T08:00:00Z', zrodlo: 'nexus-one' },
  ];
  const events = nexusApi([['Bilety są tanie.']]);

  it('lists the conversations of the Nexus history and continues one', async () => {
    const element = app(async (url, init) => {
      if (url.endsWith('/api/conversations') && !init.method) return json(past);
      if (url.endsWith('/api/conversations/old')) {
        return json({
          id: 'old',
          turns: [
            { type: 'user', items: [{ kind: 'text', text: 'Dokąd jechać?' }] },
            {
              type: 'assistant',
              items: [
                { kind: 'thinking', text: 'hmm' },
                { kind: 'text', text: 'Do Lizbony.' },
              ],
            },
            { type: 'assistant', items: [{ kind: 'tool' }] },
          ],
        });
      }
      if (url.endsWith('/api/conversations/old/messages')) return json({ run_id: 'r-1' }, 202);
      return events(url, init);
    });
    await settle(element);
    click(button(element, 'History'));
    await until(() => textOf(element).includes('Plan wyjazdu'));
    const items = [...element.querySelectorAll<HTMLElement>('.history__item')];
    // Newest first; a conversation without a title still has a name.
    expect(textOf(items[0]!)).toContain('Conversation');
    expect(textOf(items[0]!)).toContain('in Nexus One');
    expect(textOf(items[1]!)).toContain('in the Nexus app');
    click(items[1]!);
    await until(() => textOf(element).includes('Do Lizbony.'));
    expect(textOf(element)).toContain('Dokąd jechać?');
    expect(textOf(element)).not.toContain('hmm');
    expect(element.querySelector('.history')).toBeNull();
    element.draft = 'A bilety?';
    await element.send();
    await until(() => textOf(element).includes('Bilety są tanie.'));
    expect(requests.some((r) => r.url.endsWith('/api/conversations/old/messages'))).toBe(true);
    expect(
      requests.some((r) => r.init.method === 'POST' && r.url.endsWith('/api/conversations')),
    ).toBe(false);
    click(button(element, 'New conversation'));
    await settle(element);
    expect(element.querySelector('.turn')).toBeNull();
  });

  it('shows an empty history, closes the list and reports errors', async () => {
    let listed: unknown = { items: [] };
    const element = app((url) => {
      if (url.endsWith('/api/conversations')) return json(listed);
      if (url.endsWith('/api/conversations/gone')) return json({ detail: 'Nie ma' }, 404);
      if (url.endsWith('/api/conversations/plain')) {
        return json({ turns: [{ type: 'user', text: 'Cześć' }, { type: 'assistant' }] });
      }
      return json({}, 500);
    });
    await settle(element);
    click(button(element, 'History'));
    await until(() => textOf(element).includes('No saved conversations yet.'));
    click(button(element, 'History'));
    await settle(element);
    expect(textOf(element)).not.toContain('No saved conversations yet.');
    listed = {
      items: [{ id: 'gone', title: 'Stara', updated_at: '2026-09-01T00:00:00Z', zrodlo: '' }],
    };
    click(button(element, 'History'));
    await until(() => textOf(element).includes('Stara'));
    click(element.querySelector<HTMLElement>('.history__item')!);
    await until(() => element.querySelector('nx-alert') !== null);
    await element.openConversation('plain');
    await settle(element);
    expect(textOf(element)).toContain('Cześć');
    listed = 'broken';
    element.history = undefined;
    vi.spyOn(element, 'fetchImpl').mockRejectedValueOnce(new TypeError('offline'));
    await element.toggleHistory();
    await settle(element);
    expect(element.history).toBeUndefined();
    expect(element.error).toBeDefined();
  });
});

describe('assistant history in an incognito window', () => {
  it('offers no history and never continues a kept conversation', async () => {
    bridge.config.incognito = true;
    const element = app(() => json([]));
    await until(() => element.config !== undefined);
    await settle(element);
    expect([...element.querySelectorAll('nx-button')].map((b) => textOf(b).trim())).not.toContain(
      'History',
    );
    await element.openConversation('old');
    expect(requests).toEqual([]);
    expect(element.incognito).toBe(true);
  });
});

describe('assistant with documents', () => {
  /** Nexus Cloud and conversation endpoints a document goes through. */
  function documents(extra: (url: URL) => Response | undefined = () => undefined) {
    return (url: string) => {
      const parsed = new URL(url);
      const special = extra(parsed);
      if (special) return special;
      if (parsed.pathname === '/api/cloud/folder') return json({}, 201);
      if (parsed.pathname === '/api/cloud/file') return json({});
      if (parsed.pathname === '/api/cloud/to-conversation') {
        return json({ conversation_id: 'c-1', run_id: 'r-1' });
      }
      if (parsed.pathname === '/api/runs/r-1/events') return nexusEvents(['Streszczenie']);
      throw new Error(`unexpected ${url}`);
    };
  }

  const bodyOf = (pathname: string) =>
    requests.find((request) => new URL(request.url).pathname === pathname)?.body;

  it('hands an open PDF to Nexus as a file, because the viewer gives the page no text', async () => {
    bridge.page = {
      title: 'Raport',
      url: 'https://example.com/raport%20roczny.pdf',
      text: '',
      mimeType: 'application/pdf',
    };
    bridge.activeFile = {
      name: 'raport%20roczny.pdf',
      mimeType: 'application/pdf',
      data: btoa('%PDF-1.7'),
    };
    const element = app(documents());
    await until(() => element.config !== undefined);
    await element.pageTask('summarize');
    await settle(element);
    const upload = requests.find((request) => new URL(request.url).pathname === '/api/cloud/file');
    expect(new URL(upload!.url).searchParams.get('path')).toBe('/Nexus One/raport roczny.pdf');
    expect(bodyOf('/api/cloud/to-conversation')).toMatchObject({
      paths: ['/Nexus One/raport roczny.pdf'],
      text: 'Summarise page',
      send: true,
    });
    expect(textOf(element)).toContain('Streszczenie');
    expect(requests.some((request) => new URL(request.url).pathname === '/api/conversations')).toBe(
      false,
    );
  });

  it('reports a PDF that cannot be read again and a plan that does not cover the Cloud', async () => {
    bridge.page = {
      title: 'R',
      url: 'https://example.com/r.pdf',
      text: '',
      mimeType: 'application/pdf',
    };
    const element = app(documents());
    await until(() => element.config !== undefined);
    await element.pageTask('explain');
    expect(element.error).toBe('errorTitle');
    expect(requests.some((request) => request.url.includes('do-rozmowy'))).toBe(false);

    bridge.activeFile = { name: 'r.pdf', mimeType: 'application/pdf', data: btoa('x') };
    const refused = app(
      documents((url) =>
        url.pathname === '/api/cloud/file'
          ? json({ kod: 'wymagana_usluga_nexus', zakup_url: 'https://nexus.test/plans' }, 402)
          : undefined,
      ),
    );
    await until(() => refused.config !== undefined);
    await refused.pageTask('explain');
    expect(refused.error).toBe('assistantNeedsPlan');
    expect(refused.plansUrl).toBe('https://nexus.test/plans');
  });

  it('attaches files from the computer to the next message only', async () => {
    const element = app(documents());
    await until(() => element.config !== undefined);
    await element.attachFromComputer([new File(['x'], 'notatki.docx')]);
    await settle(element);
    expect(element.attachments).toEqual([
      { path: '/Nexus One/notatki.docx', name: 'notatki.docx' },
    ]);
    expect(textOf(element)).toContain('notatki.docx');
    element.draft = 'Streść notatki';
    await element.send();
    expect(bodyOf('/api/cloud/to-conversation')).toMatchObject({
      paths: ['/Nexus One/notatki.docx'],
      text: 'Streść notatki',
    });
    expect(element.attachments).toEqual([]);
  });

  it('removes an attachment before sending and reports a failed upload', async () => {
    const element = app(
      documents((url) =>
        url.pathname === '/api/cloud/file' && url.searchParams.get('path')?.endsWith('zly.pdf')
          ? json({ detail: 'disk' }, 500)
          : undefined,
      ),
    );
    await until(() => element.config !== undefined);
    await element.attachFromComputer([new File(['x'], 'dobry.pdf')]);
    element.removeAttachment('/Nexus One/dobry.pdf');
    expect(element.attachments).toEqual([]);
    await element.attachFromComputer([new File(['x'], 'zly.pdf')]);
    expect(element.attachments).toEqual([]);
    expect(element.error).toBeDefined();
    expect(element.uploading).toBe(false);
  });
});

describe('assistant actions between Nexus One and Nexus', () => {
  const page = {
    title: 'Koncert Chopina',
    url: 'https://filharmonia.example/koncert',
    text: 'Sala kameralna, piątek 19:00.',
  };

  function nexus() {
    return app((url) => {
      const path = new URL(url).pathname;
      if (path === '/api/cloud/folder') return json({}, 201);
      if (path === '/api/cloud/file') return json({});
      if (path === '/api/conversations') return json({ id: 'c-1' }, 201);
      if (path === '/api/conversations/c-1/messages') return json({ run_id: 'r-1' }, 202);
      if (path === '/api/runs/r-1/events') return nexusEvents(['Zapisano.']);
      throw new Error(`unexpected ${url}`);
    });
  }

  it('asks Nexus to keep the page in the knowledge base, except in an incognito conversation', async () => {
    bridge.page = page;
    const element = nexus();
    await until(() => element.config !== undefined);
    await settle(element);
    click(button(element, 'Remember in Nexus'));
    await until(() => textOf(element).includes('Zapisano.'));
    const message = requests.find((request) => request.url.endsWith('/messages'))!.body as {
      text: string;
      kontekst_strony: { adres: string };
    };
    expect(message.text).toBe('Save this page to my knowledge base and confirm briefly.');
    expect(message.kontekst_strony.adres).toBe(page.url);

    element.setIncognito(true);
    await settle(element);
    expect(button(element, 'Remember in Nexus').hasAttribute('disabled')).toBe(true);
  });

  it('saves the page as a Markdown file in the pages folder of the Cloud', async () => {
    bridge.page = page;
    const element = nexus();
    await until(() => element.config !== undefined);
    await element.savePageToFiles();
    await settle(element);
    const folders = requests
      .filter((request) => new URL(request.url).pathname === '/api/cloud/folder')
      .map((request) => (request.body as { path: string }).path);
    expect(folders).toEqual(['/Nexus One', '/Nexus One/Strony']);
    const upload = requests.find((request) => new URL(request.url).pathname === '/api/cloud/file');
    expect(new URL(upload!.url).searchParams.get('path')).toBe(
      '/Nexus One/Strony/Koncert Chopina.md',
    );
    expect(textOf(element)).toContain('Saved in Nexus Cloud');
  });

  it('saves an open PDF itself and reports a page that cannot be read', async () => {
    bridge.page = { ...page, mimeType: 'application/pdf' };
    bridge.activeFile = { name: 'koncert.pdf', mimeType: 'application/pdf', data: btoa('%PDF') };
    const element = nexus();
    await until(() => element.config !== undefined);
    await element.savePageToFiles();
    const upload = requests.find((request) => new URL(request.url).pathname === '/api/cloud/file');
    expect(new URL(upload!.url).searchParams.get('path')).toBe('/Nexus One/koncert.pdf');

    bridge.getActivePageContent.mockRejectedValueOnce(new Error('bridge'));
    await element.savePageToFiles();
    expect(element.error).toBe('errorTitle');
    expect(element.uploading).toBe(false);
  });

  it('opens the Nexus calendar with the page and tells when there is no page', async () => {
    bridge.page = page;
    const element = nexus();
    await until(() => element.config !== undefined);
    await element.addToCalendar();
    const url = new URL(bridge.opened[0]!);
    expect(url.origin + url.pathname).toBe('https://nexus.test/m/kalendarz');
    expect(url.searchParams.get('tytul')).toBe('Koncert Chopina');
    expect(url.searchParams.get('opis')).toBe(page.url);

    bridge.getActivePageContent.mockRejectedValueOnce(new Error('bridge'));
    await element.addToCalendar();
    expect(element.error).toBe('errorTitle');
  });

  it('opens the conversation in the Nexus app once there is one', async () => {
    bridge.page = page;
    const element = nexus();
    await until(() => element.config !== undefined);
    await settle(element);
    expect(() => button(element, 'Open in Nexus')).toThrow();
    await element.openInNexus();
    expect(bridge.opened).toEqual([]);
    element.draft = 'Cześć';
    await element.send();
    await settle(element);
    click(button(element, 'Open in Nexus'));
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened).toEqual(['https://nexus.test/c/c-1']);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
