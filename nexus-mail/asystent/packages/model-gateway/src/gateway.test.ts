import { describe, expect, it, vi } from 'vitest';
import { ModelGateway } from './gateway.js';
import { RateLimiter } from './rate-limit.js';
import { AnthropicAdapter } from './adapters/anthropic.js';
import { all, fakeFetch, streamResponse } from './test-support/streams.js';
import { type Chunk, type ProviderAdapter, ProviderError } from './types.js';

function provider(id: string, chunks: Chunk[], failAfter?: { index: number; error: Error }): ProviderAdapter {
  return {
    id,
    async *stream() {
      for (const [index, chunk] of chunks.entries()) {
        if (failAfter?.index === index) throw failAfter.error;
        yield await Promise.resolve(chunk);
      }
      if (failAfter?.index === chunks.length) throw failAfter.error;
    },
  };
}

const TEXT: Chunk[] = [
  { type: 'text', text: 'a' },
  { type: 'text', text: 'b' },
  { type: 'done', reason: 'stop' },
];

describe('ModelGateway', () => {
  it('needs a provider', () => {
    expect(() => new ModelGateway([])).toThrow('at least one');
  });

  it('streams from the first provider and tags the first chunk with its id', async () => {
    const record = vi.fn();
    const chunks = await all(
      new ModelGateway([provider('ollama', TEXT), provider('openai', TEXT)], record).stream({ messages: [] }),
    );
    expect(chunks).toEqual([
      { type: 'text', text: 'a', provider: 'ollama' },
      { type: 'text', text: 'b' },
      { type: 'done', reason: 'stop' },
    ]);
    expect(record).toHaveBeenCalledWith({ provider: 'ollama', outcome: 'ok' });
  });

  it('falls back when a provider fails with a retryable error before the first chunk', async () => {
    const record = vi.fn();
    const down = provider('ollama', [], { index: 0, error: new ProviderError('ollama', 0, 'down') });
    const chunks = await all(
      new ModelGateway([down, provider('openai', TEXT)], record).stream({ messages: [] }),
    );
    expect(chunks[0]).toMatchObject({ provider: 'openai' });
    expect(record).toHaveBeenNthCalledWith(1, { provider: 'ollama', outcome: 'failed', status: 0 });
  });

  it('falls back when a provider reports an error inside its stream before any text', async () => {
    const { fetch } = fakeFetch(
      streamResponse(
        'data: {"type":"message_start","message":{}}\n\ndata: {"type":"error","error":{"type":"overloaded_error"}}\n\n',
      ),
    );
    const overloaded = new AnthropicAdapter({ apiKey: 'k', model: 'm', fetch });
    const chunks = await all(
      new ModelGateway([overloaded, provider('ollama', TEXT)]).stream({ messages: [] }),
    );
    expect(chunks[0]).toMatchObject({ provider: 'ollama' });
  });

  it('does not fall back after text was sent', async () => {
    const broken = provider('ollama', TEXT, { index: 1, error: new ProviderError('ollama', 503, 'cut') });
    const gateway = new ModelGateway([broken, provider('openai', TEXT)]);
    const seen: Chunk[] = [];
    await expect(
      (async () => {
        for await (const chunk of gateway.stream({ messages: [] })) seen.push(chunk);
      })(),
    ).rejects.toThrow('cut');
    expect(seen).toHaveLength(1);
  });

  it('does not fall back on a non-retryable or unknown failure', async () => {
    const refused = provider('a', [], { index: 0, error: new ProviderError('a', 400, 'bad request') });
    await expect(
      all(new ModelGateway([refused, provider('b', TEXT)]).stream({ messages: [] })),
    ).rejects.toThrow('bad request');
    const record = vi.fn();
    const crashed = provider('a', [], { index: 0, error: new Error('bug') });
    await expect(
      all(new ModelGateway([crashed, provider('b', TEXT)], record).stream({ messages: [] })),
    ).rejects.toThrow('bug');
    expect(record).toHaveBeenCalledWith({ provider: 'a', outcome: 'failed' });
  });

  it('reports the last failure when every provider is down', async () => {
    const down = (id: string) =>
      provider(id, [], { index: 0, error: new ProviderError(id, 503, `${id} down`) });
    await expect(all(new ModelGateway([down('a'), down('b')]).stream({ messages: [] }))).rejects.toThrow(
      'b down',
    );
  });

  it('restricts the chain to allowed providers (local mode)', async () => {
    const gateway = new ModelGateway([provider('openai', TEXT), provider('ollama', TEXT)]).restrictedTo([
      'ollama',
    ]);
    expect((await all(gateway.stream({ messages: [] })))[0]).toMatchObject({ provider: 'ollama' });
    expect(() => new ModelGateway([provider('openai', TEXT)]).restrictedTo(['ollama'])).toThrow(
      'at least one',
    );
  });
});

describe('RateLimiter', () => {
  it('allows a burst, then asks to wait until a request refills', () => {
    let now = 0;
    const limiter = new RateLimiter(2, 6, () => now);
    expect(limiter.take('u')).toEqual({ allowed: true });
    expect(limiter.take('u')).toEqual({ allowed: true });
    expect(limiter.take('u')).toEqual({ allowed: false, retryAfterSeconds: 10 });
    expect(limiter.take('other')).toEqual({ allowed: true });
    now = 10_000;
    expect(limiter.take('u')).toEqual({ allowed: true });
  });

  it('forgets buckets that are full again', () => {
    let now = 0;
    const limiter = new RateLimiter(1, 60, () => now);
    limiter.take('a');
    now = 120_000;
    limiter.take('b');
    expect(limiter.size).toBe(1);
  });

  it('uses the system clock by default', () => {
    expect(new RateLimiter(1, 1).take('u')).toEqual({ allowed: true });
  });
});
