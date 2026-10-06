import { readNdjson, request, trimSlash } from './http.js';
import { finishReason } from './openai.js';
import {
  type Adapter,
  type AdapterOptions,
  type ChatRequest,
  type ModelInfo,
  ProviderError,
  type StreamEvent,
} from './types.js';

interface OllamaChunk {
  message?: { content?: string };
  done?: boolean;
  done_reason?: string;
  prompt_eval_count?: number;
  eval_count?: number;
  error?: string;
}

/**
 * Ollama `/api/chat`. Runs on the user's device in local mode (PRD AI-05) or next to the gateway
 * as the self-hosted default model.
 */
export class OllamaAdapter implements Adapter {
  readonly provider = 'ollama' as const;
  private readonly baseUrl: string;
  private readonly fetch: typeof fetch;

  constructor(options: AdapterOptions = {}) {
    this.baseUrl = trimSlash(options.baseUrl ?? 'http://127.0.0.1:11434');
    this.fetch = options.fetch ?? fetch;
  }

  async listModels(signal?: AbortSignal): Promise<ModelInfo[]> {
    const response = await request(this.provider, this.fetch, `${this.baseUrl}/api/tags`, {
      signal,
    });
    const body = (await response.json()) as { models?: { name: string }[] };
    return (body.models ?? []).map((model) => ({
      provider: this.provider,
      id: model.name,
      label: model.name,
    }));
  }

  async *stream(chat: ChatRequest, signal?: AbortSignal): AsyncIterable<StreamEvent> {
    const response = await request(this.provider, this.fetch, `${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: chat.model,
        messages: chat.messages,
        stream: true,
        options: {
          ...(chat.maxTokens ? { num_predict: chat.maxTokens } : {}),
          ...(chat.temperature === undefined ? {} : { temperature: chat.temperature }),
        },
      }),
      signal,
    });
    for await (const value of readNdjson(response.body!)) {
      const chunk = value as OllamaChunk;
      if (chunk.error) throw new ProviderError(this.provider, 'unavailable', chunk.error);
      if (chunk.message?.content) yield { type: 'delta', text: chunk.message.content };
      if (chunk.done) {
        yield {
          type: 'done',
          finishReason: finishReason(chunk.done_reason ?? 'stop'),
          usage: { inputTokens: chunk.prompt_eval_count ?? 0, outputTokens: chunk.eval_count ?? 0 },
        };
        return;
      }
    }
    throw new ProviderError(this.provider, 'protocol', 'Stream ended early');
  }
}
