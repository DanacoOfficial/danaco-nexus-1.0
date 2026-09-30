import {
  type Adapter,
  type ChatMessage,
  ProviderError,
  type StreamEvent,
} from '@nexus/assistant-adapters';
import type { Principal } from '@nexus/service-kit';
import type { FastifyReply } from 'fastify';
import type { Redis } from 'ioredis';
import { EventEmitter } from 'node:events';
import type { Logger } from 'pino';
import { describe, expect, it, vi } from 'vitest';
import type { AssistantConfig } from '../../src/config';
import { fitHistory, HISTORY_CHAR_BUDGET } from '../../src/conversations/conversations.service';
import { CatalogService } from '../../src/gateway/catalog.service';
import { GatewayService } from '../../src/gateway/gateway.service';
import type { SlotsService } from '../../src/gateway/slots.service';
import type { ProviderKeysService } from '../../src/keys/provider-keys.service';
import type { UsageService } from '../../src/usage/usage.service';

const principal: Principal = {
  accountId: 'a',
  sessionId: 's',
  scopes: ['nexus.assistant'],
  amr: ['pwd'],
  plan: 'free',
};

const config = {
  ASSISTANT_SERVER_MODELS: [
    { provider: 'openai', model: 'gpt' },
    { provider: 'anthropic', model: 'claude' },
    { provider: 'gemini', model: 'gemini' },
    { provider: 'openrouter', model: 'router' },
    { provider: 'ollama', model: 'local' },
  ],
  OPENAI_API_KEY: 'o',
  ANTHROPIC_API_KEY: 'a',
  GEMINI_API_KEY: 'g',
  OPENROUTER_API_KEY: 'r',
  PORTAL_ORIGIN: 'https://my.nexus.test',
  ASSISTANT_TIMEOUT_MS: 1000,
  ASSISTANT_MAX_OUTPUT_TOKENS: 16,
} as unknown as AssistantConfig;

function fakeReply() {
  const raw = Object.assign(new EventEmitter(), {
    writableFinished: false,
    destroyed: false,
    chunks: [] as string[],
    writeHead: vi.fn(),
    write(chunk: string) {
      raw.chunks.push(chunk);
    },
    end: vi.fn(),
  });
  return {
    raw,
    reply: { hijack: vi.fn(), getHeaders: () => ({}), raw } as unknown as FastifyReply,
  };
}

function adapter(stream: Adapter['stream']): Adapter {
  return { provider: 'ollama', listModels: async () => [], stream };
}

function gateway(
  candidate: Adapter,
  overrides: { slots?: Partial<SlotsService>; logger?: Partial<Logger> } = {},
) {
  const usage = { admit: vi.fn(), record: vi.fn() };
  const logger = { warn: vi.fn(), error: vi.fn(), ...overrides.logger };
  const catalog = {
    resolve: async () => ({ candidates: [{ adapter: candidate, model: 'm' }], ownKey: false }),
  };
  const slots = { acquire: async () => async () => undefined, ...overrides.slots };
  const service = new GatewayService(
    config,
    logger as unknown as Logger,
    catalog as unknown as CatalogService,
    slots as SlotsService,
    usage as unknown as UsageService,
  );
  return { service, usage, logger };
}

const messages: ChatMessage[] = [{ role: 'user', content: 'x' }];

describe('gateway', () => {
  it('reports unexpected failures as a generic stream error', async () => {
    const failing = adapter(async function* () {
      yield* [] as StreamEvent[];
      throw new ProviderError('ollama', 'unavailable', 'down');
    });
    const { service, logger } = gateway(failing, {
      logger: {
        warn: () => {
          throw new Error('log sink broken');
        },
      },
    });
    const { raw, reply } = fakeReply();
    await service.answer(principal, reply, { messages });
    expect(raw.chunks.at(-1)).toBe(
      'event: error\ndata: {"code":"provider_protocol_error","title":"The provider sent an invalid response","retryable":true}\n\n',
    );
    expect(logger.error).toHaveBeenCalled();
    expect(raw.end).toHaveBeenCalled();
  });

  it('stops waiting for a slot when the client leaves', async () => {
    const { raw, reply } = fakeReply();
    const { service } = gateway(
      adapter(async function* () {
        yield { type: 'delta', text: 'never' };
      }),
      {
        slots: {
          acquire: (_account: string, signal?: AbortSignal) =>
            new Promise((_resolve, reject) => {
              signal!.addEventListener('abort', () => reject(signal!.reason));
              raw.emit('close');
            }),
        },
      },
    );
    await expect(service.answer(principal, reply, { messages })).rejects.toMatchObject({
      code: 'client_closed',
      status: 499,
    });
    const busy = gateway(
      adapter(async function* () {}),
      {
        slots: { acquire: async () => Promise.reject(new Error('valkey down')) },
      },
    );
    await expect(busy.service.answer(principal, fakeReply().reply, { messages })).rejects.toThrow(
      'valkey down',
    );
  });

  it('ignores the close event of a finished response', async () => {
    const { raw, reply } = fakeReply();
    const { service, usage } = gateway(
      adapter(async function* () {
        raw.writableFinished = true;
        raw.emit('close');
        yield { type: 'delta', text: 'ok' };
        yield { type: 'done', finishReason: 'stop', usage: { inputTokens: 1, outputTokens: 1 } };
      }),
    );
    await service.answer(principal, reply, { messages, temperature: 0.5 });
    expect(raw.chunks.at(-1)).toContain('event: done');
    expect(usage.record).toHaveBeenCalledWith('a', { inputTokens: 1, outputTokens: 1 }, false);
  });
});

describe('history', () => {
  it('keeps the newest messages within the budget and drops empty answers', () => {
    const long = 'x'.repeat(HISTORY_CHAR_BUDGET - 2);
    expect(
      fitHistory([
        { role: 'user', content: 'newest' },
        { role: 'assistant', content: '' },
        { role: 'user', content: long },
        { role: 'assistant', content: 'too old' },
      ]),
    ).toEqual([{ role: 'user', content: 'newest' }]);
    const huge = 'y'.repeat(HISTORY_CHAR_BUDGET + 5);
    expect(fitHistory([{ role: 'user', content: huge }])[0]!.content).toHaveLength(
      HISTORY_CHAR_BUDGET,
    );
  });
});

describe('catalog', () => {
  const valkey = { get: vi.fn(), set: vi.fn() } as unknown as Redis;
  const keys = {} as ProviderKeysService;

  it('offers hosted models of every configured provider in order', async () => {
    const catalog = new CatalogService(config, vi.fn() as never, valkey, keys);
    expect(catalog.serverModels().map((model) => model.provider)).toEqual([
      'openai',
      'anthropic',
      'gemini',
      'openrouter',
    ]);
    const { candidates } = await catalog.resolve('a', 'nexus:gemini:gemini');
    expect(candidates.map((candidate) => candidate.model)).toEqual([
      'gemini',
      'gpt',
      'claude',
      'router',
    ]);
    await expect(catalog.resolve('a', 'nexus:ollama:local')).rejects.toMatchObject({
      code: 'model_not_found',
    });
    await expect(catalog.resolve('a', 'key:only')).rejects.toMatchObject({
      code: 'model_not_found',
    });
    await catalog.ping();
  });

  it('reports a missing configuration and pings Ollama', async () => {
    const listed = vi.fn(async () => Response.json({ models: [] }));
    const local = new CatalogService(
      {
        ...config,
        OLLAMA_URL: 'http://ollama:11434',
        OPENAI_API_KEY: undefined,
        ANTHROPIC_API_KEY: undefined,
        GEMINI_API_KEY: undefined,
        OPENROUTER_API_KEY: undefined,
        ASSISTANT_SERVER_MODELS: [],
      } as AssistantConfig,
      listed as never,
      valkey,
      keys,
    );
    await expect(local.resolve('a')).rejects.toMatchObject({ code: 'model_not_found' });
    await local.ping();
    expect(listed).toHaveBeenCalledWith('http://ollama:11434/api/tags', expect.anything());
  });
});
