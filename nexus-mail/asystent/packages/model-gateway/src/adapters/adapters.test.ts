import { describe, expect, it } from 'vitest';
import { all, fakeFetch, streamResponse } from '../test-support/streams.js';
import { type ModelRequest, ProviderError } from '../types.js';
import { AnthropicAdapter } from './anthropic.js';
import { GeminiAdapter } from './gemini.js';
import { OllamaAdapter } from './ollama.js';
import { OpenAiAdapter } from './openai.js';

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

const sse = (...events: unknown[]) =>
  events.map((event) => `data: ${typeof event === 'string' ? event : JSON.stringify(event)}\n\n`).join('');

describe('OpenAiAdapter', () => {
  it('streams text, usage and the finish reason (recorded Chat Completions stream)', async () => {
    const { fetch, requests } = fakeFetch(
      streamResponse(
        sse(
          { choices: [{ delta: { role: 'assistant', content: '' }, finish_reason: null }] },
          { choices: [{ delta: { content: 'Krótko' }, finish_reason: null }] },
          { choices: [{ delta: { content: ': spotkanie.' }, finish_reason: 'stop' }] },
          { choices: [], usage: { prompt_tokens: 12, completion_tokens: 4 } },
          '[DONE]',
        ),
      ),
    );
    const adapter = new OpenAiAdapter({ apiKey: 'k', model: 'gpt-x', fetch });
    expect(await all(adapter.stream(REQUEST))).toEqual([
      { type: 'text', text: 'Krótko' },
      { type: 'text', text: ': spotkanie.' },
      { type: 'usage', inputTokens: 12, outputTokens: 4 },
      { type: 'done', reason: 'stop' },
    ]);
    expect(requests[0]?.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(requests[0]?.headers.get('authorization')).toBe('Bearer k');
    expect(requests[0]?.body).toMatchObject({
      model: 'gpt-x',
      stream: true,
      max_tokens: 64,
      temperature: 0.2,
    });
  });

  it('serves OpenRouter through a different base URL and headers', async () => {
    const { fetch, requests } = fakeFetch(streamResponse(sse({ choices: [{ delta: { content: 'x' } }] })));
    const adapter = new OpenAiAdapter({
      id: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1/',
      apiKey: 'k',
      model: 'meta/llama',
      headers: { 'x-title': 'Nexus Mail' },
      fetch,
    });
    expect(adapter.id).toBe('openrouter');
    expect(await all(adapter.stream({ messages: [{ role: 'user', content: 'a' }], model: 'other' }))).toEqual(
      [
        { type: 'text', text: 'x' },
        { type: 'done', reason: 'other' },
      ],
    );
    expect(requests[0]?.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(requests[0]?.headers.get('x-title')).toBe('Nexus Mail');
    expect(requests[0]?.body).not.toHaveProperty('max_tokens');
    expect(requests[0]?.body.model).toBe('other');
  });

  it('turns an in-stream error into a retryable failure without echoing it', async () => {
    const { fetch } = fakeFetch(streamResponse(sse({ error: { message: 'quoted input' } })));
    const failure = await all(new OpenAiAdapter({ apiKey: 'k', model: 'm', fetch }).stream(REQUEST)).catch(
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(ProviderError);
    expect((failure as ProviderError).retryable).toBe(true);
    expect((failure as ProviderError).message).not.toContain('quoted input');
  });

  it('turns malformed stream data into a retryable failure without echoing it', async () => {
    const { fetch } = fakeFetch(streamResponse(sse('{"choices": quoted input')));
    const failure = await all(new OpenAiAdapter({ apiKey: 'k', model: 'm', fetch }).stream(REQUEST)).catch(
      (error: unknown) => error,
    );
    expect(failure).toMatchObject({ status: 502, retryable: true, message: 'openai: malformed stream' });
  });
});

describe('AnthropicAdapter', () => {
  it('moves system text to the system field and streams deltas (recorded Messages stream)', async () => {
    const { fetch, requests } = fakeFetch(
      streamResponse(
        [
          'event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":20}}}\n\n',
          'event: content_block_start\ndata: {"type":"content_block_start","index":0}\n\n',
          'event: ping\ndata: {"type":"ping"}\n\n',
          'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Spotkanie"}}\n\n',
          'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"input_json_delta"}}\n\n',
          'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":3}}\n\n',
          'event: message_stop\ndata: {"type":"message_stop"}\n\n',
        ].join(''),
      ),
    );
    const adapter = new AnthropicAdapter({ apiKey: 'k', model: 'claude-x', fetch });
    expect(await all(adapter.stream(REQUEST))).toEqual([
      { type: 'text', text: 'Spotkanie' },
      { type: 'usage', inputTokens: 20, outputTokens: 3 },
      { type: 'done', reason: 'stop' },
    ]);
    expect(requests[0]?.url).toBe('https://api.anthropic.com/v1/messages');
    expect(requests[0]?.headers.get('x-api-key')).toBe('k');
    expect(requests[0]?.body).toMatchObject({
      system: 'Jesteś asystentem.',
      max_tokens: 64,
      temperature: 0.2,
    });
    expect((requests[0]?.body.messages as unknown[]).length).toBe(3);
  });

  it('defaults the token limit, omits an empty system and tolerates missing usage', async () => {
    const { fetch, requests } = fakeFetch(
      streamResponse(sse({ type: 'message_start', message: {} }, { type: 'message_delta', delta: {} })),
    );
    const chunks = await all(
      new AnthropicAdapter({ apiKey: 'k', model: 'm', fetch }).stream({
        messages: [{ role: 'user', content: 'a' }],
      }),
    );
    expect(chunks).toEqual([
      { type: 'usage', inputTokens: 0, outputTokens: 0 },
      { type: 'done', reason: 'other' },
    ]);
    expect(requests[0]?.body).toMatchObject({ max_tokens: 1024 });
    expect(requests[0]?.body).not.toHaveProperty('system');
  });

  it('fails on an error event', async () => {
    const { fetch } = fakeFetch(streamResponse(sse({ type: 'error', error: { type: 'overloaded_error' } })));
    await expect(
      all(new AnthropicAdapter({ apiKey: 'k', model: 'm', fetch }).stream(REQUEST)),
    ).rejects.toBeInstanceOf(ProviderError);
  });
});

describe('GeminiAdapter', () => {
  it('maps roles, sends the system instruction and streams parts (recorded SSE stream)', async () => {
    const { fetch, requests } = fakeFetch(
      streamResponse(
        sse(
          { candidates: [{ content: { parts: [{ text: 'Spo' }, { text: 'tkanie' }] } }] },
          {
            candidates: [{ content: { parts: [{}] }, finishReason: 'MAX_TOKENS' }],
            usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 2 },
          },
        ),
      ),
    );
    const adapter = new GeminiAdapter({ apiKey: 'k', model: 'gemini-x', fetch });
    expect(await all(adapter.stream(REQUEST))).toEqual([
      { type: 'text', text: 'Spo' },
      { type: 'text', text: 'tkanie' },
      { type: 'usage', inputTokens: 9, outputTokens: 2 },
      { type: 'done', reason: 'length' },
    ]);
    expect(requests[0]?.url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-x:streamGenerateContent?alt=sse',
    );
    expect(requests[0]?.headers.get('x-goog-api-key')).toBe('k');
    expect(requests[0]?.body).toMatchObject({
      systemInstruction: { parts: [{ text: 'Jesteś asystentem.' }] },
      generationConfig: { maxOutputTokens: 64, temperature: 0.2 },
    });
    expect((requests[0]?.body.contents as { role: string }[]).map((content) => content.role)).toEqual([
      'user',
      'model',
      'user',
    ]);
  });

  it('works without a system instruction, usage or candidates', async () => {
    const { fetch, requests } = fakeFetch(streamResponse(sse({}, { usageMetadata: {} })));
    const chunks = await all(
      new GeminiAdapter({ apiKey: 'k', model: 'g', fetch }).stream({
        messages: [{ role: 'user', content: 'a' }],
      }),
    );
    expect(chunks).toEqual([
      { type: 'usage', inputTokens: 0, outputTokens: 0 },
      { type: 'done', reason: 'other' },
    ]);
    expect(requests[0]?.body).not.toHaveProperty('systemInstruction');
  });

  it('fails on an error object in the stream', async () => {
    const { fetch } = fakeFetch(streamResponse(sse({ error: { code: 503, message: 'overloaded' } })));
    await expect(
      all(new GeminiAdapter({ apiKey: 'k', model: 'g', fetch }).stream(REQUEST)),
    ).rejects.toMatchObject({ provider: 'gemini', retryable: true });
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
    const adapter = new OllamaAdapter({ model: 'qwen2.5:0.5b', fetch });
    expect(await all(adapter.stream(REQUEST))).toEqual([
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
