import {
  type Adapter,
  type Candidate,
  createAdapter,
  type ModelInfo,
  openRouterAdapter,
  type Provider,
} from '@nexus/assistant-adapters';
import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '@nexus/service-kit';
import type { Redis } from 'ioredis';
import { ASSISTANT_CONFIG, type AssistantConfig } from '../config.js';
import { ProviderKeysService } from '../keys/provider-keys.service.js';
import { FETCH } from './fetch.js';

export const VALKEY = Symbol('VALKEY');
const MODEL_CACHE_SECONDS = 600;

export interface CatalogModel {
  /** `nexus:<provider>:<model>` for hosted models, `key:<keyId>:<model>` for a user's own key. */
  id: string;
  provider: Provider;
  model: string;
  label: string;
  source: 'nexus' | 'own_key';
  keyId?: string;
  contextTokens?: number;
}

export interface Resolved {
  candidates: Candidate[];
  /** Requests on the user's own key do not consume the plan's token allowance. */
  ownKey: boolean;
}

/** Hosted models from configuration plus models reachable with the user's own keys. */
@Injectable()
export class CatalogService {
  private readonly server = new Map<Provider, Adapter>();

  constructor(
    @Inject(ASSISTANT_CONFIG) private readonly config: AssistantConfig,
    @Inject(FETCH) private readonly fetchImpl: typeof fetch,
    @Inject(VALKEY) private readonly valkey: Redis,
    private readonly keys: ProviderKeysService,
  ) {
    const http = fetchImpl;
    if (config.OLLAMA_URL)
      this.server.set(
        'ollama',
        createAdapter('ollama', { baseUrl: config.OLLAMA_URL, fetch: http }),
      );
    if (config.OPENAI_API_KEY) {
      this.server.set(
        'openai',
        createAdapter('openai', {
          apiKey: config.OPENAI_API_KEY,
          baseUrl: config.OPENAI_BASE_URL,
          fetch: http,
        }),
      );
    }
    if (config.ANTHROPIC_API_KEY) {
      this.server.set(
        'anthropic',
        createAdapter('anthropic', { apiKey: config.ANTHROPIC_API_KEY, fetch: http }),
      );
    }
    if (config.GEMINI_API_KEY) {
      this.server.set(
        'gemini',
        createAdapter('gemini', { apiKey: config.GEMINI_API_KEY, fetch: http }),
      );
    }
    if (config.OPENROUTER_API_KEY) {
      this.server.set(
        'openrouter',
        openRouterAdapter({
          apiKey: config.OPENROUTER_API_KEY,
          appUrl: config.PORTAL_ORIGIN,
          fetch: http,
        }),
      );
    }
  }

  /** Hosted models whose provider is configured, in fallback order. */
  serverModels(): CatalogModel[] {
    return this.config.ASSISTANT_SERVER_MODELS.filter(({ provider }) =>
      this.server.has(provider),
    ).map(({ provider, model }) => ({
      id: `nexus:${provider}:${model}`,
      provider,
      model,
      label: model,
      source: 'nexus',
    }));
  }

  private async keyModels(accountId: string, keyId: string): Promise<ModelInfo[]> {
    const cacheKey = `assistant:models:${keyId}`;
    const cached = await this.valkey.get(cacheKey);
    if (cached) return JSON.parse(cached) as ModelInfo[];
    const { provider, secret } = await this.keys.open(accountId, keyId);
    const models = await this.keys
      .adapterFor(provider, secret)
      .listModels(AbortSignal.timeout(15_000));
    await this.valkey.set(cacheKey, JSON.stringify(models), 'EX', MODEL_CACHE_SECONDS);
    return models;
  }

  async list(accountId: string): Promise<{ items: CatalogModel[]; unavailableKeys: string[] }> {
    const items = this.serverModels();
    const unavailableKeys: string[] = [];
    for (const key of await this.keys.list(accountId)) {
      try {
        for (const model of await this.keyModels(accountId, key.id)) {
          items.push({
            id: `key:${key.id}:${model.id}`,
            provider: key.provider,
            model: model.id,
            label: `${model.label} (${key.label})`,
            source: 'own_key',
            keyId: key.id,
            ...(model.contextTokens ? { contextTokens: model.contextTokens } : {}),
          });
        }
      } catch {
        unavailableKeys.push(key.id);
      }
    }
    return { items, unavailableKeys };
  }

  async resolve(accountId: string, modelId?: string): Promise<Resolved> {
    const hosted = this.serverModels();
    const toCandidate = (model: CatalogModel): Candidate => ({
      adapter: this.server.get(model.provider)!,
      model: model.model,
    });
    if (!modelId) {
      if (!hosted.length) throw new DomainError('model_not_found', 422, 'No model is configured');
      return { candidates: hosted.map(toCandidate), ownKey: false };
    }
    const [source, reference, ...rest] = modelId.split(':');
    const model = rest.join(':');
    if (source === 'nexus') {
      const index = hosted.findIndex((entry) => entry.id === modelId);
      if (index >= 0) {
        const ordered = [hosted[index]!, ...hosted.filter((_, position) => position !== index)];
        return { candidates: ordered.map(toCandidate), ownKey: false };
      }
    }
    if (source === 'key' && reference && model) {
      const { provider, secret } = await this.keys.open(accountId, reference);
      return {
        candidates: [{ adapter: this.keys.adapterFor(provider, secret), model }],
        ownKey: true,
      };
    }
    throw new DomainError(
      'model_not_found',
      422,
      'Unknown model',
      `Model ${modelId} is not available`,
    );
  }

  async ping(): Promise<void> {
    const ollama = this.server.get('ollama');
    if (ollama) await ollama.listModels(AbortSignal.timeout(3000));
  }
}
