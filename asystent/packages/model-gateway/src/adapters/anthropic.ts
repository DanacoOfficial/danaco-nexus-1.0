import { postStream } from '../http.js';
import { parseJson, serverSentEvents } from '../streams.js';
import {
  type Chunk,
  finishReason,
  type ModelRequest,
  type ProviderAdapter,
  ProviderError,
} from '../types.js';

export interface AnthropicOptions {
  baseUrl?: string;
  apiKey: string;
  model: string;
  fetch?: typeof fetch;
}

interface AnthropicEvent {
  type: string;
  message?: { usage?: { input_tokens?: number } };
  delta?: { type?: string; text?: string; stop_reason?: string | null };
  usage?: { output_tokens?: number };
}

/** Anthropic Messages API with `stream: true`; system text goes to the top-level `system` field. */
export class AnthropicAdapter implements ProviderAdapter {
  readonly id = 'anthropic';

  constructor(private readonly options: AnthropicOptions) {}

  async *stream(request: ModelRequest): AsyncGenerator<Chunk> {
    const system = request.messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content);
    const base = (this.options.baseUrl ?? 'https://api.anthropic.com').replace(/\/$/, '');
    const body = await postStream(
      this.id,
      this.options.fetch ?? fetch,
      `${base}/v1/messages`,
      { 'x-api-key': this.options.apiKey, 'anthropic-version': '2023-06-01' },
      {
        model: request.model ?? this.options.model,
        max_tokens: request.maxTokens ?? 1024,
        ...(system.length > 0 ? { system: system.join('\n\n') } : {}),
        messages: request.messages.filter((message) => message.role !== 'system'),
        stream: true,
        ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
      },
      request.signal,
    );
    let inputTokens = 0;
    let reason: 'stop' | 'length' | 'other' = 'other';
    for await (const event of serverSentEvents(body)) {
      const data = parseJson(this.id, event.data) as AnthropicEvent;
      if (data.type === 'error') throw new ProviderError(this.id, 502, `${this.id}: stream error`);
      if (data.type === 'message_start') inputTokens = data.message?.usage?.input_tokens ?? 0;
      if (data.type === 'content_block_delta' && data.delta?.type === 'text_delta' && data.delta.text)
        yield { type: 'text', text: data.delta.text };
      if (data.type === 'message_delta') {
        reason = finishReason(data.delta?.stop_reason);
        yield { type: 'usage', inputTokens, outputTokens: data.usage?.output_tokens ?? 0 };
      }
    }
    yield { type: 'done', reason };
  }
}
