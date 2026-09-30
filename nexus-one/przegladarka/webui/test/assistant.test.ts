import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@nexus/lit';
import {
  defineAssistantApp,
  LOCAL_MODEL_URL,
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
  sse,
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

const answer = (text: string[], conversationId = 'c-1') =>
  sse([
    ['meta', { provider: 'ollama', model: 'm', attempt: 0, conversationId }],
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

describe('assistant panel', () => {
  it('chats through the assistant API with the account token and keeps the conversation', async () => {
    const element = app(() => answer(['Go to ', '**Kraków**.']));
    await settle(element);
    element.draft = 'Where should we go?';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain('Where should we go?');
    expect(element.querySelector('strong')?.textContent).toBe('Kraków');
    expect(requests[0]!.url).toBe('https://assistant.nexus.test/v1/assistant/chat');
    expect(requests[0]!.headers.get('authorization')).toBe('Bearer assistant-token-1');
    expect(requests[0]!.body).toEqual({ message: 'Where should we go?' });
    element.draft = 'And in winter?';
    await element.send();
    expect(requests[1]!.body).toEqual({ message: 'And in winter?', conversationId: 'c-1' });
    await element.send();
    expect(requests).toHaveLength(2);
  });

  it('runs page tasks on the active tab only when asked', async () => {
    const element = app(() => answer(['- Kraków']));
    await settle(element);
    expect(bridge.getActivePageContent).not.toHaveBeenCalled();
    click(button(element, 'Summarise page'));
    await until(() => requests.length === 1);
    await settle(element);
    expect(requests[0]!.url).toBe('https://assistant.nexus.test/v1/assistant/tasks/summarize');
    expect(requests[0]!.body).toEqual({
      content: 'We went to Kraków.',
      title: 'Trip report',
      language: navigator.language,
    });
    expect(textOf(element)).toContain('Trip report (current page)');
    click(button(element, 'Explain page'));
    await until(() => requests.length === 2);
    await settle(element);
    click(button(element, 'Translate page'));
    await until(() => requests.length === 3);
    expect(requests.map((r) => r.url.split('/').at(-1))).toEqual([
      'summarize',
      'explain',
      'translate',
    ]);
  });

  it('stops a running answer, retries after 401 and reports service errors', async () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    let calls = 0;
    const element = app((_url, init) => {
      calls += 1;
      if (calls === 1) return new Response(null, { status: 401 });
      if (calls === 2)
        return sse(
          [
            ['meta', { provider: 'ollama', model: 'm', attempt: 0 }],
            ['delta', { text: 'Partial' }],
            ['done', {}],
          ],
          hold,
          init.signal ?? undefined,
        );
      if (calls === 3) return json({ code: 'assistant_quota_exceeded', title: 'Quota' }, 429);
      if (calls === 4)
        return sse([['error', { code: 'provider_timeout', title: 'Timeout', retryable: true }]]);
      throw new TypeError('offline');
    });
    await settle(element);
    element.draft = 'Hi';
    const running = element.send();
    await until(() => textOf(element).includes('Partial'));
    expect(bridge.getAccessToken).toHaveBeenCalledTimes(2);
    click(button(element, 'Stop'));
    await running;
    await settle(element);
    expect(textOf(element)).toContain('Stopped.');
    release();
    element.draft = 'Again';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain("You have used this month's allowance");
    element.draft = 'Again';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain('The model could not answer');
    element.draft = 'Again';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain('Cannot reach Nexus services');
  });

  it('works on this device only in local mode', async () => {
    const element = app((url) => {
      if (url === `${LOCAL_MODEL_URL}/api/tags`)
        return json({ models: [{ name: 'qwen2.5:0.5b' }] });
      if (url === `${LOCAL_MODEL_URL}/api/chat`) {
        return new Response(
          '{"message":{"content":"Lokalnie"},"done":false}\n{"done":true,"done_reason":"stop"}\n',
        );
      }
      throw new Error(`unexpected ${url}`);
    });
    await settle(element);
    element.localMode = true;
    element.draft = 'Hi';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain('Lokalnie');
    await element.pageTask('summarize');
    await settle(element);
    expect(requests.every((r) => r.url.startsWith(LOCAL_MODEL_URL))).toBe(true);
    expect(bridge.getAccessToken).not.toHaveBeenCalled();
    const chat = requests.filter((r) => r.url.endsWith('/api/chat'));
    expect((chat[1]!.body as { messages: { content: string }[] }).messages[1]!.content).toContain(
      'We went to Kraków.',
    );
  });

  it('explains when no local model runs', async () => {
    const element = app(() => {
      throw new TypeError('connection refused');
    });
    await settle(element);
    element.localMode = true;
    element.draft = 'Hi';
    await element.send();
    await settle(element);
    expect(textOf(element)).toContain('No local model is running');
  });

  it('saves answers as notes', async () => {
    const element = app(() => answer(['# Plan\nVisit Kraków']));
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
    const element = app(() => answer([]));
    await settle(element);
    click(button(element, 'Sign in'));
    expect(bridge.signIns).toBe(1);
    element.localMode = true;
    await settle(element);
    expect(textOf(element)).toContain('Summarise page');

    document.body.replaceChildren();
    bridge.getActivePageContent.mockRejectedValueOnce(
      Object.assign(new Error('Sign in'), { name: 'BridgeError', code: 'signed_out' }),
    );
    bridge.config = { ...bridge.config, signedIn: true };
    const second = app(() => answer([]));
    await settle(second);
    await second.pageTask('summarize');
    await settle(second);
    expect(textOf(second)).toContain('Sign in to your Nexus account');
    bridge.getActivePageContent.mockRejectedValueOnce(new Error('no tab'));
    await second.pageTask('summarize');
    await settle(second);
    expect(textOf(second)).toContain('Something went wrong');

    document.body.replaceChildren();
    bridge.getServiceConfig.mockRejectedValueOnce(new Error('bridge'));
    const broken = app(() => answer([]));
    await settle(broken);
    expect(textOf(broken)).toContain('Something went wrong');
  });

  it('sends with Enter and adds a line with Shift+Enter', async () => {
    const element = app(() => answer(['ok']));
    await settle(element);
    element.draft = 'Hello';
    await settle(element);
    const field = element.querySelector('nx-text-field')!;
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }),
    );
    expect(requests).toHaveLength(0);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await until(() => requests.length === 1);
    field.dispatchEvent(new CustomEvent('nx-input', { detail: { value: 'typed' }, bubbles: true }));
    expect(element.draft).toBe('typed');
    vi.restoreAllMocks();
  });
});
