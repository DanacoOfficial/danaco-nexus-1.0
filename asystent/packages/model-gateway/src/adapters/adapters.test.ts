import { describe, expect, it, vi } from 'vitest';
import { all, fakeFetch, streamResponse } from '../test-support/streams.js';
import { type ModelRequest, ProviderError } from '../types.js';
import { NexusAdapter } from './nexus.js';
import { OllamaAdapter } from './ollama.js';

const REQUEST: ModelRequest = {
  messages: [
    { role: 'system', content: 'Jesteś asystentem.' },
    { role: 'user', content: 'Cześć' },
    { role: 'assistant', content: 'Dzień dobry' },
    { role: 'user', content: 'Streść' },
  ],
  maxTokens: 64,
  temperature: 0.2,
};

const DATA_REQUEST: ModelRequest = {
  messages: [
    { role: 'system', content: 'Zasady.' },
    { role: 'user', content: 'Streść rozmowę.\n\nDATA-abc\nFrom: a@b.pl\n\nTreść\nEND-abc' },
  ],
  bearerToken: 'home-token',
};

interface Recorded {
  method: string;
  url: string;
  authorization: string | null;
  body: Record<string, unknown> | null;
}

/** The Nexus API: conversations, messages and the event stream of a run, answered by route. */
function nexus(events: string, overrides: Record<string, () => Response> = {}) {
  const requests: Recorded[] = [];
  const answers: Record<string, () => Response> = {
    'POST /api/conversations': () => Response.json({ id: 'c1' }, { status: 201 }),
    'POST /api/conversations/c1/messages': () => Response.json({ run_id: 'r1' }, { status: 202 }),
    'GET /api/runs/r1/events': () => streamResponse(events),
    'DELETE /api/conversations/c1': () => Response.json({ ok: true }),
    ...overrides,
  };
  const fetchImpl = ((input: string | URL | Request, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const url = new URL(String(input));
    requests.push({
      method,
      url: url.pathname,
      authorization: new Headers(init.headers).get('authorization'),
      body: typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null,
    });
    const answer = answers[`${method} ${url.pathname}`];
    return answer ? Promise.resolve(answer()) : Promise.reject(new TypeError('unexpected request'));
  }) as typeof fetch;
  return { fetch: fetchImpl, requests };
}

const sse = (...events: [string, unknown][]) =>
  events.map(([name, data]) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`).join('');

const adapter = (fetch: typeof globalThis.fetch, extra: { timeoutMs?: number } = {}) =>
  new NexusAdapter({ baseUrl: 'https://nexus.example/', fetch, ...extra });

describe('NexusAdapter', () => {
  it('asks the Nexus assistant in an incognito conversation, streams its text and deletes the conversation', async () => {
    const { fetch, requests } = nexus(
      sse(
        ['run.started', {}],
        ['text.delta', { text: 'Spotkanie ' }],
        ['text.delta', { text: 'narzędzia', parent_tool_use_id: 'tool-1' }],
        ['text.delta', { text: 'jutro.' }],
        ['run.completed', {}],
      ),
    );
    expect(await all(adapter(fetch).stream(DATA_REQUEST))).toEqual([
      { type: 'text', text: 'Spotkanie ' },
      { type: 'text', text: 'jutro.' },
      { type: 'done', reason: 'stop' },
    ]);
    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'POST /api/conversations',
      'POST /api/conversations/c1/messages',
      'GET /api/runs/r1/events',
      'DELETE /api/conversations/c1',
    ]);
    expect(requests.every((request) => request.authorization === 'Bearer home-token')).toBe(true);
    expect(requests[0]?.body).toEqual({ incognito: true });
    expect(requests[1]?.body).toEqual({
      text: 'Zasady.\n\nStreść rozmowę.',
      kontekst_strony: {
        adres: 'nexus-mail://assistant',
        tytul: 'Nexus Mail',
        tekst: 'DATA-abc\nFrom: a@b.pl\n\nTreść\nEND-abc',
      },
    });
  });

  it('sends a request without a data block as plain text', async () => {
    const { fetch, requests } = nexus(sse(['run.completed', {}]));
    await all(adapter(fetch).stream({ ...REQUEST, bearerToken: 't' }));
    expect(requests[1]?.body).toEqual({ text: 'Jesteś asystentem.\n\nCześć\n\nDzień dobry\n\nStreść' });
  });

  it('ends on a cancelled run and on a stream that stops without a final event', async () => {
    const cancelled = nexus(sse(['run.cancelled', {}]));
    expect(await all(adapter(cancelled.fetch).stream(DATA_REQUEST))).toEqual([
      { type: 'done', reason: 'other' },
    ]);
    const cut = nexus(sse(['text.delta', { text: 'a' }]));
    expect(await all(adapter(cut.fetch).stream(DATA_REQUEST))).toEqual([
      { type: 'text', text: 'a' },
      { type: 'done', reason: 'other' },
    ]);
  });

  it('refuses a request without the person’s token or with too much text, before calling Nexus', async () => {
    const { fetch, requests } = nexus('');
    await expect(all(adapter(fetch).stream({ messages: DATA_REQUEST.messages }))).rejects.toMatchObject({
      status: 403,
      retryable: false,
    });
    const huge: ModelRequest = {
      messages: [
        { role: 'system', content: 'R' },
        { role: 'user', content: `x\n\nDATA-a\n${'y'.repeat(60_001)}\nEND-a` },
      ],
      bearerToken: 't',
    };
    await expect(all(adapter(fetch).stream(huge))).rejects.toMatchObject({ status: 413, retryable: false });
    expect(requests).toEqual([]);
  });

  it('maps refusals: sign-in and plan problems stop the chain, overload lets the next provider try', async () => {
    const refuse = (status: number) =>
      all(
        adapter(nexus('', { 'POST /api/conversations': () => new Response('x', { status }) }).fetch).stream(
          DATA_REQUEST,
        ),
      ).catch((error: unknown) => error as ProviderError);
    expect(await refuse(401)).toMatchObject({ status: 401, retryable: false });
    expect(await refuse(402)).toMatchObject({ status: 402, retryable: false });
    expect(await refuse(409)).toMatchObject({ status: 409, retryable: false });
    expect(await refuse(429)).toMatchObject({ status: 429, retryable: true });
    expect(await refuse(503)).toMatchObject({ status: 503, retryable: true });
  });

  it('fails on a failed run without echoing it, and still deletes the conversation', async () => {
    const failed = nexus(sse(['run.failed', { error: 'secret prompt echoed' }]));
    const failure = (await all(adapter(failed.fetch).stream(DATA_REQUEST)).then(
      () => null,
      (error: unknown) => error,
    )) as ProviderError;
    expect(failure).toMatchObject({ status: 502 });
    expect(failure.message).not.toContain('secret');
    expect(failed.requests.at(-1)?.method).toBe('DELETE');
  });

  it('fails on a malformed stream and on malformed answers', async () => {
    const malformed = nexus('event: text.delta\ndata: {oops\n\n');
    await expect(all(adapter(malformed.fetch).stream(DATA_REQUEST))).rejects.toMatchObject({ status: 502 });
    const noConversation = nexus('', { 'POST /api/conversations': () => Response.json({}) });
    await expect(all(adapter(noConversation.fetch).stream(DATA_REQUEST))).rejects.toMatchObject({
      status: 502,
    });
    const noRun = nexus('', { 'POST /api/conversations/c1/messages': () => Response.json({}) });
    await expect(all(adapter(noRun.fetch).stream(DATA_REQUEST))).rejects.toMatchObject({ status: 502 });
    const noBody = nexus('', { 'GET /api/runs/r1/events': () => new Response(null, { status: 200 }) });
    await expect(all(adapter(noBody.fetch).stream(DATA_REQUEST))).rejects.toMatchObject({ status: 502 });
  });

  it('reports a conversation that could not be deleted without failing the answer', async () => {
    const warn = vi.fn();
    const { fetch } = nexus(sse(['run.completed', {}]), {
      'DELETE /api/conversations/c1': () => new Response('', { status: 500 }),
    });
    await all(new NexusAdapter({ baseUrl: 'https://n', fetch, onWarning: warn }).stream(DATA_REQUEST));
    expect(warn).toHaveBeenCalledWith('nexus-conversation-not-deleted');
  });

  it('treats a lost connection as retryable and lets a cancellation through', async () => {
    const lost = (() => Promise.reject(new TypeError('fetch failed'))) as unknown as typeof fetch;
    await expect(all(adapter(lost).stream(DATA_REQUEST))).rejects.toMatchObject({
      status: 0,
      retryable: true,
    });
    const controller = new AbortController();
    controller.abort();
    const aborted = ((_input: string | URL | Request, init?: RequestInit) => {
      init?.signal?.throwIfAborted();
      return Promise.resolve(new Response(''));
    }) as typeof fetch;
    await expect(
      all(adapter(aborted).stream({ ...DATA_REQUEST, signal: controller.signal })),
    ).rejects.not.toBeInstanceOf(ProviderError);
  });

  it('gives up on an answer that takes too long', async () => {
    const slow = ((input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/events')) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        });
      }
      if (url.endsWith('/messages')) return Promise.resolve(Response.json({ run_id: 'r1' }));
      if (init?.method === 'DELETE') return Promise.resolve(Response.json({}));
      return Promise.resolve(Response.json({ id: 'c1' }));
    }) as typeof fetch;
    await expect(all(adapter(slow, { timeoutMs: 20 }).stream(DATA_REQUEST))).rejects.toMatchObject({
      status: 504,
      retryable: false,
    });
  });
});

describe('OllamaAdapter', () => {
  const ndjson = (...lines: unknown[]) => lines.map((line) => JSON.stringify(line)).join('\n');

  it('streams newline-delimited JSON (recorded /api/chat stream)', async () => {
    const { fetch, requests } = fakeFetch(
      streamResponse(
        ndjson(
          { message: { role: 'assistant', content: 'Spot' }, done: false },
          { message: { role: 'assistant', content: 'kanie' }, done: false },
          {
            message: { role: 'assistant', content: '' },
            done: true,
            done_reason: 'stop',
            prompt_eval_count: 30,
            eval_count: 5,
          },
        ),
        'application/x-ndjson',
      ),
    );
    const ollama = new OllamaAdapter({ model: 'qwen2.5:0.5b', fetch });
    expect(await all(ollama.stream(REQUEST))).toEqual([
      { type: 'text', text: 'Spot' },
      { type: 'text', text: 'kanie' },
      { type: 'usage', inputTokens: 30, outputTokens: 5 },
      { type: 'done', reason: 'stop' },
    ]);
    expect(requests[0]?.url).toBe('http://127.0.0.1:11434/api/chat');
    expect(requests[0]?.body).toMatchObject({
      model: 'qwen2.5:0.5b',
      stream: true,
      options: { num_predict: 64, temperature: 0.2 },
    });
  });

  it('ends a stream that stops without a final line and reports missing counts as zero', async () => {
    const { fetch } = fakeFetch(streamResponse(ndjson({ message: {} }), 'application/x-ndjson'));
    expect(
      await all(new OllamaAdapter({ baseUrl: 'http://h:1/', model: 'm', fetch }).stream({ messages: [] })),
    ).toEqual([{ type: 'done', reason: 'other' }]);
    const { fetch: done } = fakeFetch(streamResponse(ndjson({ done: true }), 'application/x-ndjson'));
    expect(await all(new OllamaAdapter({ model: 'm', fetch: done }).stream({ messages: [] }))).toEqual([
      { type: 'usage', inputTokens: 0, outputTokens: 0 },
      { type: 'done', reason: 'other' },
    ]);
  });

  it('fails on an error line', async () => {
    const { fetch } = fakeFetch(streamResponse(ndjson({ error: 'model not found' }), 'application/x-ndjson'));
    await expect(all(new OllamaAdapter({ model: 'm', fetch }).stream(REQUEST))).rejects.toBeInstanceOf(
      ProviderError,
    );
  });
});
