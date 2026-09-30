import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  AnthropicAdapter,
  createAdapter,
  finishReason,
  GeminiAdapter,
  OllamaAdapter,
  OpenAiAdapter,
  openRouterAdapter,
  ProviderError,
  readSse,
  type Adapter,
  type StreamEvent,
} from '../src/index';

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

/** Serves a body in small chunks so parsers see events split across reads. */
function streamOf(text: string, chunk = 17): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close();
      controller.enqueue(bytes.slice(offset, offset + chunk));
      offset += chunk;
    },
  });
}

function fakeFetch(respond: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit; body: unknown }[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, init, body: init.body ? JSON.parse(String(init.body)) : undefined });
    return respond(url, init);
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

const ok = (text: string, type = 'text/event-stream') =>
  new Response(streamOf(text), { headers: { 'content-type': type } });

async function collect(adapter: Adapter, maxTokens?: number): Promise<StreamEvent[]> {
  const events: StreamEvent[] = [];
  for await (const event of adapter.stream({
    model: 'm',
    messages: [
      { role: 'system', content: 'Be brief.' },
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello' },
      { role: 'user', content: 'Again' },
    ],
    maxTokens,
    temperature: 0.2,
  })) {
    events.push(event);
  }
  return events;
}

const text = (events: StreamEvent[]) =>
  events.map((event) => (event.type === 'delta' ? event.text : '')).join('');

describe('OpenAI', () => {
  it('streams deltas and usage from a recorded response', async () => {
    const { fetch, calls } = fakeFetch(() => ok(fixture('openai-chat.sse')));
    const events = await collect(new OpenAiAdapter({ apiKey: 'sk-test', fetch }), 64);
    expect(text(events)).toBe('Hello! How can I help?');
    expect(events.at(-1)).toEqual({
      type: 'done',
      finishReason: 'stop',
      usage: { inputTokens: 19, outputTokens: 7 },
    });
    expect(calls[0]!.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(new Headers(calls[0]!.init.headers).get('authorization')).toBe('Bearer sk-test');
    expect(calls[0]!.body).toMatchObject({
      model: 'm',
      stream: true,
      stream_options: { include_usage: true },
      max_completion_tokens: 64,
      temperature: 0.2,
    });
  });

  it('lists chat models only', async () => {
    const { fetch } = fakeFetch(() =>
      Response.json({
        data: [{ id: 'gpt-5' }, { id: 'o4-mini' }, { id: 'text-embedding-3-large' }],
      }),
    );
    const models = await new OpenAiAdapter({ fetch }).listModels();
    expect(models.map((model) => model.id)).toEqual(['gpt-5', 'o4-mini']);
    expect(models[0]).toEqual({ provider: 'openai', id: 'gpt-5', label: 'gpt-5' });
  });

  it('reports errors sent inside the stream and streams that stop early', async () => {
    const broken = fakeFetch(() => ok('data: {"error":{"message":"server_error"}}\n\n'));
    await expect(collect(new OpenAiAdapter({ fetch: broken.fetch }))).rejects.toMatchObject({
      kind: 'unavailable',
      message: 'server_error',
    });
    const cut = fakeFetch(() => ok('data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n'));
    await expect(collect(new OpenAiAdapter({ fetch: cut.fetch }))).rejects.toMatchObject({
      kind: 'protocol',
    });
    const blank = fakeFetch(() => ok('data: {"error":{}}\n\n'));
    await expect(collect(new OpenAiAdapter({ fetch: blank.fetch }))).rejects.toThrow(
      'Stream error',
    );
    const bad = fakeFetch(() => ok('data: {not json\n\n'));
    await expect(collect(new OpenAiAdapter({ fetch: bad.fetch }))).rejects.toMatchObject({
      kind: 'protocol',
    });
  });

  it('counts missing usage fields as zero', async () => {
    const { fetch } = fakeFetch(() =>
      ok(
        'data: {"choices":[{"delta":{},"finish_reason":"length"}],"usage":{}}\n\ndata: [DONE]\n\n',
      ),
    );
    const events = await collect(new OpenAiAdapter({ fetch }));
    expect(events).toEqual([
      { type: 'done', finishReason: 'length', usage: { inputTokens: 0, outputTokens: 0 } },
    ]);
  });
});

describe('OpenRouter', () => {
  it('uses the OpenAI protocol with its own base URL, headers and token field', async () => {
    const { fetch, calls } = fakeFetch((url) =>
      url.endsWith('/models')
        ? Response.json({
            data: [{ id: 'meta/llama-4', name: 'Llama 4', context_length: 131072 }, {}],
          })
        : ok(fixture('openai-chat.sse')),
    );
    const adapter = openRouterAdapter({ apiKey: 'or', fetch, appUrl: 'https://nexus-one.app' });
    expect(adapter.provider).toBe('openrouter');
    const events = await collect(adapter, 32);
    expect(text(events)).toBe('Hello! How can I help?');
    expect(calls[0]!.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(calls[0]!.body).toMatchObject({ max_tokens: 32 });
    const headers = new Headers(calls[0]!.init.headers);
    expect(headers.get('http-referer')).toBe('https://nexus-one.app');
    expect(headers.get('x-title')).toBe('Nexus One');
    const models = await adapter.listModels();
    expect(models[0]).toEqual({
      provider: 'openrouter',
      id: 'meta/llama-4',
      label: 'Llama 4',
      contextTokens: 131072,
    });
    expect(headers.get('authorization')).toBe('Bearer or');
    await openRouterAdapter({ fetch }).listModels();
    expect(new Headers(calls.at(-1)!.init.headers).has('http-referer')).toBe(false);
  });
});

describe('Anthropic', () => {
  it('streams text deltas, usage and the stop reason', async () => {
    const { fetch, calls } = fakeFetch(() => ok(fixture('anthropic-messages.sse')));
    const events = await collect(new AnthropicAdapter({ apiKey: 'ak', fetch }));
    expect(text(events)).toBe('Hello!');
    expect(events.at(-1)).toEqual({
      type: 'done',
      finishReason: 'stop',
      usage: { inputTokens: 25, outputTokens: 15 },
    });
    expect(calls[0]!.url).toBe('https://api.anthropic.com/v1/messages');
    const headers = new Headers(calls[0]!.init.headers);
    expect(headers.get('x-api-key')).toBe('ak');
    expect(headers.get('anthropic-version')).toBe('2023-06-01');
    expect(calls[0]!.body).toMatchObject({
      system: 'Be brief.',
      max_tokens: 4096,
      messages: [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello' },
        { role: 'user', content: 'Again' },
      ],
    });
  });

  it('maps overload errors to a retryable failure', async () => {
    const { fetch } = fakeFetch(() => ok(fixture('anthropic-overloaded.sse')));
    const failure = await collect(new AnthropicAdapter({ fetch })).catch((error) => error);
    expect(failure).toBeInstanceOf(ProviderError);
    expect(failure).toMatchObject({ kind: 'unavailable', retryable: true, message: 'Overloaded' });
    const other = fakeFetch(() => ok('data: {"type":"error","error":{}}\n\n'));
    await expect(collect(new AnthropicAdapter({ fetch: other.fetch }))).rejects.toMatchObject({
      kind: 'protocol',
      message: 'Stream error',
    });
    const cut = fakeFetch(() => ok('data: {"type":"message_start","message":{}}\n\n'));
    await expect(collect(new AnthropicAdapter({ fetch: cut.fetch }), 10)).rejects.toMatchObject({
      kind: 'protocol',
    });
  });

  it('handles sparse events and lists models', async () => {
    const { fetch, calls } = fakeFetch((url) =>
      url.includes('/v1/models')
        ? Response.json({
            data: [{ id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5' }, { id: 'x' }],
          })
        : ok(
            'data: {"type":"content_block_delta","delta":{"type":"input_json_delta"}}\n\n' +
              'data: {"type":"message_delta","delta":{}}\n\n',
          ),
    );
    const adapter = new AnthropicAdapter({ fetch });
    const events = await adapter.stream({ model: 'm', messages: [{ role: 'user', content: 'x' }] });
    const collected: StreamEvent[] = [];
    for await (const event of events) collected.push(event);
    expect(collected).toEqual([
      { type: 'done', finishReason: 'other', usage: { inputTokens: 0, outputTokens: 0 } },
    ]);
    expect(calls[0]!.body).not.toHaveProperty('system');
    expect(await adapter.listModels()).toEqual([
      { provider: 'anthropic', id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
      { provider: 'anthropic', id: 'x', label: 'x' },
    ]);
    const empty = fakeFetch(() => Response.json({}));
    expect(await new AnthropicAdapter({ fetch: empty.fetch }).listModels()).toEqual([]);
  });
});

describe('Gemini', () => {
  it('streams parts, usage and the finish reason', async () => {
    const { fetch, calls } = fakeFetch(() => ok(fixture('gemini-stream.sse')));
    const events = await collect(new GeminiAdapter({ apiKey: 'gk', fetch }), 50);
    expect(text(events)).toBe('Hello there!');
    expect(events.at(-1)).toEqual({
      type: 'done',
      finishReason: 'stop',
      usage: { inputTokens: 8, outputTokens: 3 },
    });
    expect(calls[0]!.url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/m:streamGenerateContent?alt=sse',
    );
    expect(new Headers(calls[0]!.init.headers).get('x-goog-api-key')).toBe('gk');
    expect(calls[0]!.body).toEqual({
      contents: [
        { role: 'user', parts: [{ text: 'Hi' }] },
        { role: 'model', parts: [{ text: 'Hello' }] },
        { role: 'user', parts: [{ text: 'Again' }] },
      ],
      systemInstruction: { parts: [{ text: 'Be brief.' }] },
      generationConfig: { maxOutputTokens: 50, temperature: 0.2 },
    });
  });

  it('reports blocked prompts, stream errors and early ends', async () => {
    const blocked = fakeFetch(() =>
      ok('data: {"promptFeedback":{"blockReason":"SAFETY"},"usageMetadata":{}}\n\n'),
    );
    expect((await collect(new GeminiAdapter({ fetch: blocked.fetch }))).at(-1)).toEqual({
      type: 'done',
      finishReason: 'content_filter',
      usage: { inputTokens: 0, outputTokens: 0 },
    });
    const failing = fakeFetch(() => ok('data: {"error":{"message":"internal"}}\n\n'));
    await expect(collect(new GeminiAdapter({ fetch: failing.fetch }))).rejects.toThrow('internal');
    const blank = fakeFetch(() => ok('data: {"error":{}}\n\n'));
    await expect(collect(new GeminiAdapter({ fetch: blank.fetch }))).rejects.toThrow(
      'Stream error',
    );
    const cut = fakeFetch(() => ok('data: {"candidates":[{"content":{"parts":[{}]}}]}\n\n'));
    await expect(collect(new GeminiAdapter({ fetch: cut.fetch }))).rejects.toMatchObject({
      kind: 'protocol',
    });
  });

  it('lists generative models without the resource prefix', async () => {
    const { fetch } = fakeFetch(() =>
      Response.json({
        models: [
          {
            name: 'models/gemini-2.5-pro',
            displayName: 'Gemini 2.5 Pro',
            inputTokenLimit: 1048576,
            supportedGenerationMethods: ['generateContent', 'countTokens'],
          },
          { name: 'models/gemini-x', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] },
          { name: 'models/legacy' },
        ],
      }),
    );
    expect(await new GeminiAdapter({ fetch }).listModels()).toEqual([
      { provider: 'gemini', id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', contextTokens: 1048576 },
      { provider: 'gemini', id: 'gemini-x', label: 'gemini-x' },
    ]);
    const empty = fakeFetch(() => Response.json({}));
    expect(await new GeminiAdapter({ fetch: empty.fetch }).listModels()).toEqual([]);
  });
});

describe('Ollama', () => {
  it('streams a recorded local response', async () => {
    const { fetch, calls } = fakeFetch(() =>
      ok(fixture('ollama-chat.ndjson'), 'application/x-ndjson'),
    );
    const events = await collect(new OllamaAdapter({ fetch }), 12);
    expect(text(events).length).toBeGreaterThan(0);
    const done = events.at(-1)!;
    expect(done.type).toBe('done');
    if (done.type === 'done') {
      expect(done.usage.inputTokens).toBeGreaterThan(0);
      expect(done.usage.outputTokens).toBeGreaterThan(0);
      expect(['stop', 'length']).toContain(done.finishReason);
    }
    expect(calls[0]!.url).toBe('http://127.0.0.1:11434/api/chat');
    expect(calls[0]!.body).toMatchObject({
      stream: true,
      options: { num_predict: 12, temperature: 0.2 },
    });
  });

  it('lists installed models and reports failures', async () => {
    const { fetch } = fakeFetch((url) =>
      url.endsWith('/api/tags')
        ? new Response(fixture('ollama-tags.json'))
        : ok('{"error":"model runner has unexpectedly stopped"}\n'),
    );
    const adapter = new OllamaAdapter({ fetch, baseUrl: 'http://ollama:11434/' });
    expect((await adapter.listModels()).map((model) => model.id)).toContain('qwen2.5:0.5b');
    await expect(collect(adapter)).rejects.toMatchObject({ kind: 'unavailable' });
    const cut = fakeFetch(() => ok('{"message":{"content":"a"},"done":false}\n\n'));
    await expect(collect(new OllamaAdapter({ fetch: cut.fetch }))).rejects.toMatchObject({
      kind: 'protocol',
    });
    const bare = fakeFetch(() => ok('{"done":true}'));
    expect(await collect(new OllamaAdapter({ fetch: bare.fetch }))).toEqual([
      { type: 'done', finishReason: 'stop', usage: { inputTokens: 0, outputTokens: 0 } },
    ]);
    const empty = fakeFetch(() => Response.json({}));
    expect(await new OllamaAdapter({ fetch: empty.fetch }).listModels()).toEqual([]);
  });
});

describe('HTTP failures', () => {
  const adapters = (fetch: typeof globalThis.fetch) => [
    new OpenAiAdapter({ fetch }),
    new AnthropicAdapter({ fetch }),
    new GeminiAdapter({ fetch }),
    new OllamaAdapter({ fetch }),
  ];

  it.each([
    [401, '', 'unauthorized', false],
    [404, '', 'model_not_found', false],
    [402, '', 'quota_exceeded', false],
    [429, '{"error":{"code":"insufficient_quota"}}', 'quota_exceeded', false],
    [429, '', 'rate_limited', true],
    [504, '', 'timeout', true],
    [503, '', 'unavailable', true],
    [400, '', 'bad_request', false],
  ])('maps HTTP %i to %s', async (status, body, kind, retryable) => {
    const { fetch } = fakeFetch(
      () => new Response(body, { status, headers: { 'retry-after': '3' } }),
    );
    for (const adapter of adapters(fetch)) {
      const failure = await collect(adapter).catch((error) => error);
      expect(failure).toMatchObject({ kind, retryable, status, provider: adapter.provider });
      expect(failure.retryAfterSeconds).toBe(3);
    }
  });

  it('reads Retry-After dates and ignores invalid values', async () => {
    const future = new Date(Date.now() + 10_000).toUTCString();
    const dated = fakeFetch(
      () => new Response('', { status: 429, headers: { 'retry-after': future } }),
    );
    const failure = await collect(new OpenAiAdapter({ fetch: dated.fetch })).catch(
      (error) => error,
    );
    expect(failure.retryAfterSeconds).toBeGreaterThanOrEqual(9);
    const invalid = fakeFetch(
      () => new Response('', { status: 429, headers: { 'retry-after': 'soon' } }),
    );
    const other = await collect(new OpenAiAdapter({ fetch: invalid.fetch })).catch(
      (error) => error,
    );
    expect(other.retryAfterSeconds).toBeUndefined();
  });

  it('maps network failures, timeouts and empty bodies', async () => {
    const down = fakeFetch(() => {
      throw new TypeError('fetch failed');
    });
    await expect(collect(new OllamaAdapter({ fetch: down.fetch }))).rejects.toMatchObject({
      kind: 'unavailable',
    });
    const slow = fakeFetch(() => {
      throw new DOMException('timed out', 'TimeoutError');
    });
    await expect(collect(new OllamaAdapter({ fetch: slow.fetch }))).rejects.toMatchObject({
      kind: 'timeout',
    });
    const empty = fakeFetch(() => new Response(null, { status: 200 }));
    await expect(collect(new OllamaAdapter({ fetch: empty.fetch }))).rejects.toMatchObject({
      kind: 'protocol',
    });
    const unreadable = fakeFetch(() => {
      const response = new Response('', { status: 500 });
      vi.spyOn(response, 'text').mockRejectedValue(new Error('reset'));
      return response;
    });
    await expect(collect(new OllamaAdapter({ fetch: unreadable.fetch }))).rejects.toMatchObject({
      kind: 'unavailable',
    });
  });

  it('passes caller aborts through unchanged', async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch } = fakeFetch((_url, init) => {
      throw init.signal!.reason;
    });
    const adapter = new OllamaAdapter({ fetch });
    const run = async () => {
      for await (const event of adapter.stream({ model: 'm', messages: [] }, controller.signal)) {
        void event;
      }
    };
    await expect(run()).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('SSE parsing', () => {
  it('handles CRLF, comments, multi-line data, fields without values and a missing final blank line', async () => {
    const events = [];
    for await (const event of readSse(
      streamOf(': keep-alive\r\nevent: a\r\ndata: 1\r\ndata: 2\r\nid\r\n\r\ndata:x', 3),
    )) {
      events.push(event);
    }
    expect(events).toEqual([
      { event: 'a', data: '1\n2' },
      { event: undefined, data: 'x' },
    ]);
  });
});

describe('finish reasons', () => {
  it.each([
    ['stop', 'stop'],
    ['end_turn', 'stop'],
    ['STOP', 'stop'],
    ['length', 'length'],
    ['max_tokens', 'length'],
    ['MAX_TOKENS', 'length'],
    ['content_filter', 'content_filter'],
    ['SAFETY', 'content_filter'],
    ['refusal', 'content_filter'],
    ['tool_use', 'other'],
    [null, 'other'],
  ])('maps %s to %s', (value, expected) => {
    expect(finishReason(value)).toBe(expected);
  });

  it('sends minimal Gemini requests without system text or sampling options', async () => {
    const { fetch, calls } = fakeFetch(() => ok(fixture('gemini-stream.sse')));
    for await (const event of new GeminiAdapter({ fetch }).stream({
      model: 'm',
      messages: [{ role: 'user', content: 'Hi' }],
    })) {
      void event;
    }
    expect(calls[0]!.body).toEqual({
      contents: [{ role: 'user', parts: [{ text: 'Hi' }] }],
      generationConfig: {},
    });
  });
});

describe('createAdapter', () => {
  it('creates an adapter for every provider', () => {
    for (const provider of ['openai', 'openrouter', 'anthropic', 'gemini', 'ollama'] as const) {
      expect(createAdapter(provider).provider).toBe(provider);
    }
    expect(createAdapter('ollama', { baseUrl: 'http://x' })).toBeInstanceOf(OllamaAdapter);
  });
});
