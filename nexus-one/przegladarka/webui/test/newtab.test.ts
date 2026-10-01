import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  defineNewTabApp,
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
  settle,
  sse,
  textOf,
  until,
} from './support.js';

defineNewTabApp();

let bridge: FakeBridge;
let requests: { url: string; body: unknown; headers: Headers }[];

function page(
  handler: (url: string, init: RequestInit) => Response | Promise<Response> = () => json({}),
) {
  const element = mount<NexusNewTabApp>('nexus-newtab-app');
  element.fetchImpl = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const request = new Request(input, init);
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

const answer = (text: string[]) =>
  sse([
    ['meta', { provider: 'ollama', model: 'm', attempt: 0, conversationId: 'c-1' }],
    ...text.map((part): [string, unknown] => ['delta', { text: part }]),
    ['done', { finishReason: 'stop', usage: { inputTokens: 1, outputTokens: 1 } }],
  ]);

beforeEach(() => {
  bridge = install();
  requests = [];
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
    expect(textOf(element)).toContain('1 tabs');
    expect(textOf(element)).not.toContain('Empty');
    click(element.querySelector<HTMLElement>('.shortcut')!);
    expect(bridge.opened).toEqual(['https://www.example.com/']);
    click(element.querySelector<HTMLElement>('.card__row--action')!);
    await until(() => bridge.openedWorkspaces.length === 1);
    expect(bridge.openedWorkspaces).toEqual(['w1']);
  });

  it('asks the assistant inline with the account token and keeps the conversation', async () => {
    const element = page(() => answer(['Go to ', '**Kraków**.']));
    await until(() => element.config !== undefined);
    await element.submit();
    expect(requests).toHaveLength(0);
    element.draft = 'Where should we go?';
    await element.submit(new Event('submit'));
    await settle(element);
    expect(textOf(element)).toContain('Where should we go?');
    expect(element.querySelector('.bubble--assistant strong')?.textContent).toBe('Kraków');
    expect(requests[0]!.url).toBe('https://assistant.nexus.test/v1/assistant/chat');
    expect(requests[0]!.headers.get('authorization')).toBe('Bearer assistant-token-1');
    expect(requests[0]!.body).toEqual({ message: 'Where should we go?' });
    const field = element.querySelector<HTMLTextAreaElement>('.composer__input')!;
    field.value = 'And in winter?';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }),
    );
    expect(requests).toHaveLength(1);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await until(() => requests.length === 2);
    expect(requests[1]!.body).toEqual({ message: 'And in winter?', conversationId: 'c-1' });
  });

  it('collapses, expands and restarts the conversation', async () => {
    bridge.layout = { ...bridge.layout, conversationCollapsed: true };
    const element = page(() => answer(['Hi']));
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
    expect(requests.at(-1)!.body).toEqual({ message: 'Again' });
  });

  it('stops an answer and reports service errors', async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    let calls = 0;
    const element = page((_url, init) => {
      calls += 1;
      if (calls === 1)
        return sse(
          [
            ['meta', { provider: 'ollama', model: 'm', attempt: 0 }],
            ['delta', { text: 'Partial' }],
            ['done', {}],
          ],
          hold,
          init.signal ?? undefined,
        );
      if (calls === 2)
        return sse([['error', { code: 'rate_limited', title: 'Busy', retryable: true }]]);
      return json({ code: 'assistant_quota_exceeded', title: 'Quota' }, 429);
    });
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
    expect(textOf(element)).toContain('busy');
    element.draft = 'Once more';
    await element.submit();
    await settle(element);
    expect(textOf(element)).toContain("this month's allowance");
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

  it('greets by time of day and colours tiles by host', () => {
    expect(greetingKey(8)).toBe('newtabGreetingMorning');
    expect(greetingKey(13)).toBe('newtabGreetingDay');
    expect(greetingKey(20)).toBe('newtabGreetingEvening');
    expect(tileColour('example.com')).toBe(tileColour('example.com'));
    expect(tileColour('example.com')).toMatch(/^#[0-9A-F]{6}$/);
  });
});
