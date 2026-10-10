import { postStream } from '../http.js';
import { parseJson, serverSentEvents } from '../streams.js';
import {
  type Chunk,
  finishReason,
  type ModelRequest,
  type ProviderAdapter,
  ProviderError,
} from '../types.js';

export interface OpenAiOptions {
  /** `openai`, or `openrouter` for the OpenAI-compatible OpenRouter API. */
  id?: string;
  baseUrl?: string;
  apiKey: string;
  model: string;
  /** Extra headers, e.g. OpenRouter's `HTTP-Referer` and `X-Title`. */
  headers?: Record<string, string>;
  fetch?: typeof fetch;
}

interface CompletionChunk {
  choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens: number; completion_tokens: number } | null;
  error?: { message?: string };
}

/** OpenAI Chat Completions with `stream: true`; OpenRouter speaks the same protocol. */
export class OpenAiAdapter implements ProviderAdapter {
  readonly id: string;

  constructor(private readonly options: OpenAiOptions) {
    this.id = options.id ?? 'openai';
  }

  async *stream(request: ModelRequest): AsyncGenerator<Chunk> {
    const base = (this.options.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
    const body = await postStream(
      this.id,
      this.options.fetch ?? fetch,
      `${base}/chat/completions`,
      { authorization: `Bearer ${this.options.apiKey}`, ...this.options.headers },
      {
        model: request.model ?? this.options.model,
        messages: request.messages,
        stream: true,
        stream_options: { include_usage: true },
        ...(request.maxTokens !== undefined ? { max_tokens: request.maxTokens } : {}),
        ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
      },
      request.signal,
    );
    let reason: Chunk | null = null;
    for await (const event of serverSentEvents(body)) {
      if (event.data === '[DONE]') break;
      const data = parseJson(this.id, event.data) as CompletionChunk;
      if (data.error) throw new ProviderError(this.id, 502, `${this.id}: stream error`);
      const choice = data.choices?.[0];
      const text = choice?.delta?.content;
      if (text) yield { type: 'text', text };
      if (choice?.finish_reason) reason = { type: 'done', reason: finishReason(choice.finish_reason) };
      if (data.usage)
        yield {
          type: 'usage',
          inputTokens: data.usage.prompt_tokens,
          outputTokens: data.usage.completion_tokens,
        };
    }
    yield reason ?? { type: 'done', reason: 'other' };
  }
}
