import { postStream } from '../http.js';
import { jsonLines } from '../streams.js';
import {
  type Chunk,
  finishReason,
  type ModelRequest,
  type ProviderAdapter,
  ProviderError,
} from '../types.js';

export interface OllamaOptions {
  baseUrl?: string;
  model: string;
  fetch?: typeof fetch;
}

interface OllamaLine {
  message?: { content?: string };
  done?: boolean;
  done_reason?: string;
  prompt_eval_count?: number;
  eval_count?: number;
  error?: string;
}

/** Ollama `/api/chat` streaming newline-delimited JSON; runs on the user's own hardware (local mode). */
export class OllamaAdapter implements ProviderAdapter {
  readonly id = 'ollama';

  constructor(private readonly options: OllamaOptions) {}

  async *stream(request: ModelRequest): AsyncGenerator<Chunk> {
    const base = (this.options.baseUrl ?? 'http://127.0.0.1:11434').replace(/\/$/, '');
    const body = await postStream(
      this.id,
      this.options.fetch ?? fetch,
      `${base}/api/chat`,
      {},
      {
        model: request.model ?? this.options.model,
        messages: request.messages,
        stream: true,
        options: {
          ...(request.maxTokens !== undefined ? { num_predict: request.maxTokens } : {}),
          ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
        },
      },
      request.signal,
    );
    for await (const value of jsonLines(this.id, body)) {
      const line = value as OllamaLine;
      if (line.error) throw new ProviderError(this.id, 502, `${this.id}: stream error`);
      if (line.message?.content) yield { type: 'text', text: line.message.content };
      if (line.done) {
        yield { type: 'usage', inputTokens: line.prompt_eval_count ?? 0, outputTokens: line.eval_count ?? 0 };
        yield { type: 'done', reason: finishReason(line.done_reason) };
        return;
      }
    }
    yield { type: 'done', reason: 'other' };
  }
}
