import { parseJson, readSse, request, trimSlash } from './http.js';
import {
  type Adapter,
  type AdapterOptions,
  type ChatRequest,
  type FinishReason,
  type ModelInfo,
  type Provider,
  ProviderError,
  type StreamEvent,
} from './types.js';

interface ChatChunk {
  choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
  error?: { message?: string; code?: string | number };
}

export function finishReason(value: string | null | undefined): FinishReason {
  switch (value) {
    case 'stop':
    case 'end_turn':
    case 'STOP':
      return 'stop';
    case 'length':
    case 'max_tokens':
    case 'MAX_TOKENS':
      return 'length';
    case 'content_filter':
    case 'SAFETY':
    case 'refusal':
      return 'content_filter';
    default:
      return 'other';
  }
}

export interface OpenAiCompatibleOptions extends AdapterOptions {
  provider?: Extract<Provider, 'openai' | 'openrouter'>;
  headers?: Record<string, string>;
  /** Chat models only; embeddings, audio and image models are not offered to users. */
  modelFilter?: (id: string) => boolean;
  /** OpenAI renamed the limit; OpenAI-compatible services still expect `max_tokens`. */
  maxTokensField?: 'max_completion_tokens' | 'max_tokens';
}

const OPENAI_CHAT_MODEL = /^(gpt-|o\d|chatgpt-)/;

/** OpenAI Chat Completions API with streaming (`stream_options.include_usage`). */
export class OpenAiAdapter implements Adapter {
  readonly provider: Extract<Provider, 'openai' | 'openrouter'>;
  private readonly baseUrl: string;
  private readonly fetch: typeof fetch;

  constructor(private readonly options: OpenAiCompatibleOptions) {
    this.provider = options.provider ?? 'openai';
    this.baseUrl = trimSlash(options.baseUrl ?? 'https://api.openai.com/v1');
    this.fetch = options.fetch ?? fetch;
  }

  private headers(): Record<string, string> {
    return {
      authorization: `Bearer ${this.options.apiKey ?? ''}`,
      'content-type': 'application/json',
      ...this.options.headers,
    };
  }

  async listModels(signal?: AbortSignal): Promise<ModelInfo[]> {
    const response = await request(this.provider, this.fetch, `${this.baseUrl}/models`, {
      headers: this.headers(),
      signal,
    });
    const body = (await response.json()) as {
      data?: { id: string; name?: string; context_length?: number }[];
    };
    const filter = this.options.modelFilter ?? ((id: string) => OPENAI_CHAT_MODEL.test(id));
    return (body.data ?? [])
      .filter((model) => filter(model.id))
      .map((model) => ({
        provider: this.provider,
        id: model.id,
        label: model.name ?? model.id,
        ...(model.context_length ? { contextTokens: model.context_length } : {}),
      }));
  }

  async *stream(chat: ChatRequest, signal?: AbortSignal): AsyncIterable<StreamEvent> {
    const response = await request(this.provider, this.fetch, `${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model: chat.model,
        messages: chat.messages,
        stream: true,
        stream_options: { include_usage: true },
        ...(chat.maxTokens
          ? { [this.options.maxTokensField ?? 'max_completion_tokens']: chat.maxTokens }
          : {}),
        ...(chat.temperature === undefined ? {} : { temperature: chat.temperature }),
      }),
      signal,
    });
    let finish: FinishReason | undefined;
    const usage = { inputTokens: 0, outputTokens: 0 };
    for await (const message of readSse(response.body!)) {
      if (message.data === '[DONE]') break;
      const chunk = parseJson(this.provider, message.data) as ChatChunk;
      if (chunk.error) {
        throw new ProviderError(
          this.provider,
          'unavailable',
          chunk.error.message ?? 'Stream error',
        );
      }
      const choice = chunk.choices?.[0];
      const text = choice?.delta?.content;
      if (text) yield { type: 'delta', text };
      if (choice?.finish_reason) finish = finishReason(choice.finish_reason);
      if (chunk.usage) {
        usage.inputTokens = chunk.usage.prompt_tokens ?? 0;
        usage.outputTokens = chunk.usage.completion_tokens ?? 0;
      }
    }
    if (!finish) throw new ProviderError(this.provider, 'protocol', 'Stream ended early');
    yield { type: 'done', finishReason: finish, usage };
  }
}

/** OpenRouter speaks the OpenAI protocol; its model list already contains only chat models. */
export function openRouterAdapter(options: AdapterOptions & { appUrl?: string }): OpenAiAdapter {
  return new OpenAiAdapter({
    ...options,
    provider: 'openrouter',
    baseUrl: options.baseUrl ?? 'https://openrouter.ai/api/v1',
    headers: {
      ...(options.appUrl ? { 'http-referer': options.appUrl } : {}),
      'x-title': 'Nexus One',
    },
    modelFilter: () => true,
    maxTokensField: 'max_tokens',
  });
}
