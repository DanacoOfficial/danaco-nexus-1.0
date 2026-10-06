/* eslint-disable require-yield -- scripted adapters that fail before streaming anything */
import { describe, expect, it, vi } from 'vitest';
import {
  type Adapter,
  type ChatRequest,
  type GatewayEvent,
  ProviderError,
  type StreamEvent,
  streamWithFallback,
} from '../src/index';

const done: StreamEvent = {
  type: 'done',
  finishReason: 'stop',
  usage: { inputTokens: 1, outputTokens: 1 },
};

function scripted(
  provider: Adapter['provider'],
  script: (request: ChatRequest, signal?: AbortSignal) => AsyncIterable<StreamEvent>,
): Adapter {
  return { provider, listModels: async () => [], stream: script };
}

async function run(iterable: AsyncIterable<GatewayEvent>) {
  const events: GatewayEvent[] = [];
  for await (const event of iterable) events.push(event);
  return events;
}

const chat = { messages: [{ role: 'user' as const, content: 'x' }] };

describe('streamWithFallback', () => {
  it('uses the first model that answers', async () => {
    const failures: string[] = [];
    const events = await run(
      streamWithFallback(
        [
          {
            adapter: scripted('openai', async function* () {
              throw new ProviderError('openai', 'rate_limited', 'busy', 429);
            }),
            model: 'a',
          },
          {
            adapter: scripted('ollama', async function* (request) {
              yield { type: 'delta', text: request.model };
              yield done;
            }),
            model: 'b',
          },
        ],
        chat,
        {
          timeoutMs: 1000,
          onFailure: (candidate, error) => failures.push(`${candidate.model}:${error.kind}`),
        },
      ),
    );
    expect(events).toEqual([
      { type: 'meta', provider: 'openai', model: 'a', attempt: 0 },
      { type: 'meta', provider: 'ollama', model: 'b', attempt: 1 },
      { type: 'delta', text: 'b' },
      done,
    ]);
    expect(failures).toEqual(['a:rate_limited']);
  });

  it('does not switch models once text was streamed', async () => {
    const second = vi.fn(async function* () {
      yield done;
    });
    const events: GatewayEvent[] = [];
    const failure = await (async () => {
      for await (const event of streamWithFallback(
        [
          {
            adapter: scripted('openai', async function* () {
              yield { type: 'delta', text: 'partial' };
              throw new ProviderError('openai', 'unavailable', 'lost');
            }),
            model: 'a',
          },
          { adapter: scripted('ollama', second), model: 'b' },
        ],
        chat,
        { timeoutMs: 1000 },
      )) {
        events.push(event);
      }
    })().catch((error) => error);
    expect(failure).toMatchObject({ kind: 'unavailable' });
    expect(events.at(-1)).toEqual({ type: 'delta', text: 'partial' });
    expect(second).not.toHaveBeenCalled();
  });

  it('stops on failures that another model would repeat', async () => {
    const failure = await run(
      streamWithFallback(
        [
          {
            adapter: scripted('openai', async function* () {
              throw new ProviderError('openai', 'bad_request', 'too long', 400);
            }),
            model: 'a',
          },
          {
            adapter: scripted('ollama', async function* () {
              yield done;
            }),
            model: 'b',
          },
        ],
        chat,
        { timeoutMs: 1000 },
      ),
    ).catch((error) => error);
    expect(failure).toMatchObject({ kind: 'bad_request' });
  });

  it('turns timeouts and unexpected errors into provider errors and reports the last one', async () => {
    const hanging = scripted('anthropic', async function* (_request, signal) {
      await new Promise((_resolve, reject) =>
        signal!.addEventListener('abort', () => reject(signal!.reason)),
      );
      yield done;
    });
    const crashing = scripted('gemini', async function* () {
      throw new Error('boom');
    });
    const failures: ProviderError[] = [];
    const failure = await run(
      streamWithFallback(
        [
          { adapter: hanging, model: 'slow' },
          { adapter: crashing, model: 'broken' },
        ],
        chat,
        { timeoutMs: 20, onFailure: (_candidate, error) => failures.push(error) },
      ),
    ).catch((error) => error);
    expect(failures.map((error) => error.kind)).toEqual(['timeout', 'protocol']);
    expect(failure).toBe(failures[1]);
    expect(failure.message).toContain('boom');
  });

  it('rethrows caller aborts without trying other models', async () => {
    const controller = new AbortController();
    const second = vi.fn(async function* () {
      yield done;
    });
    const failure = await run(
      streamWithFallback(
        [
          {
            adapter: scripted('openai', async function* (_request, signal) {
              controller.abort();
              throw signal!.reason;
            }),
            model: 'a',
          },
          { adapter: scripted('ollama', second), model: 'b' },
        ],
        chat,
        { timeoutMs: 1000, signal: controller.signal },
      ),
    ).catch((error) => error);
    expect(failure).toMatchObject({ name: 'AbortError' });
    expect(second).not.toHaveBeenCalled();
  });

  it('requires at least one candidate', async () => {
    await expect(run(streamWithFallback([], chat, { timeoutMs: 1 }))).rejects.toThrow(RangeError);
  });
});
