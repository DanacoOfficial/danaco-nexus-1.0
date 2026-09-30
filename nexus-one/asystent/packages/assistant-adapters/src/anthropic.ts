import { parseJson, readSse, request, trimSlash } from './http.js';
import { finishReason } from './openai.js';
import {
  type Adapter,
  type AdapterOptions,
  type ChatRequest,
  type FinishReason,
  type ModelInfo,
  ProviderError,
  type StreamEvent,
} from './types.js';

export const ANTHROPIC_VERSION = '2023-06-01';
/** The Messages API requires a limit; used when the caller sets none. */
export const ANTHROPIC_DEFAULT_MAX_TOKENS = 4096;

interface AnthropicEvent {
  type: string;
  message?: { usage?: { input_tokens?: number; output_tokens?: number } };
  delta?: { type?: string; text?: string; stop_reason?: string | null };
  usage?: { output_tokens?: number };
  error?: { type?: string; message?: string };
}

/** Anthropic Messages API with streaming events. */
export class AnthropicAdapter implements Adapter {
  readonly provider = 'anthropic' as const;
  private readonly baseUrl: string;
  private readonly fetch: typeof fetch;

  constructor(private readonly options: AdapterOptions) {
    this.baseUrl = trimSlash(options.baseUrl ?? 'https://api.anthropic.com');
    this.fetch = options.fetch ?? fetch;
  }

  private headers(): Record<string, string> {
    return {
      'x-api-key': this.options.apiKey ?? '',
      'anthropic-version': ANTHROPIC_VERSION,
      'content-type': 'application/json',
    };
  }

  async listModels(signal?: AbortSignal): Promise<ModelInfo[]> {
    const response = await request(
      this.provider,
      this.fetch,
      `${this.baseUrl}/v1/models?limit=100`,
      {
        headers: this.headers(),
        signal,
      },
    );
    const body = (await response.json()) as { data?: { id: string; display_name?: string }[] };
    return (body.data ?? []).map((model) => ({
      provider: this.provider,
      id: model.id,
      label: model.display_name ?? model.id,
    }));
  }

  async *stream(chat: ChatRequest, signal?: AbortSignal): AsyncIterable<StreamEvent> {
    const system = chat.messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n\n');
    const response = await request(this.provider, this.fetch, `${this.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model: chat.model,
        max_tokens: chat.maxTokens ?? ANTHROPIC_DEFAULT_MAX_TOKENS,
        ...(system ? { system } : {}),
        messages: chat.messages
          .filter((message) => message.role !== 'system')
          .map(({ role, content }) => ({ role, content })),
        stream: true,
        ...(chat.temperature === undefined ? {} : { temperature: chat.temperature }),
      }),
      signal,
    });
    const usage = { inputTokens: 0, outputTokens: 0 };
    let finish: FinishReason | undefined;
    for await (const message of readSse(response.body!)) {
      const event = parseJson(this.provider, message.data) as AnthropicEvent;
      switch (event.type) {
        case 'message_start':
          usage.inputTokens = event.message?.usage?.input_tokens ?? 0;
          usage.outputTokens = event.message?.usage?.output_tokens ?? 0;
          break;
        case 'content_block_delta':
          if (event.delta?.type === 'text_delta' && event.delta.text) {
            yield { type: 'delta', text: event.delta.text };
          }
          break;
        case 'message_delta':
          finish = finishReason(event.delta?.stop_reason);
          usage.outputTokens = event.usage?.output_tokens ?? usage.outputTokens;
          break;
        case 'error':
          throw new ProviderError(
            this.provider,
            event.error?.type === 'overloaded_error' ? 'unavailable' : 'protocol',
            event.error?.message ?? 'Stream error',
          );
        default:
          break;
      }
      if (event.type === 'message_stop') break;
    }
    if (!finish) throw new ProviderError(this.provider, 'protocol', 'Stream ended early');
    yield { type: 'done', finishReason: finish, usage };
  }
}
