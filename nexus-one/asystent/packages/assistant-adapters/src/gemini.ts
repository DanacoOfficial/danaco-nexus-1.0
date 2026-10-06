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

interface GeminiChunk {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

/** Google Gemini API (`streamGenerateContent` with `alt=sse`). */
export class GeminiAdapter implements Adapter {
  readonly provider = 'gemini' as const;
  private readonly baseUrl: string;
  private readonly fetch: typeof fetch;

  constructor(private readonly options: AdapterOptions) {
    this.baseUrl = trimSlash(options.baseUrl ?? 'https://generativelanguage.googleapis.com');
    this.fetch = options.fetch ?? fetch;
  }

  private headers(): Record<string, string> {
    return { 'x-goog-api-key': this.options.apiKey ?? '', 'content-type': 'application/json' };
  }

  async listModels(signal?: AbortSignal): Promise<ModelInfo[]> {
    const response = await request(
      this.provider,
      this.fetch,
      `${this.baseUrl}/v1beta/models?pageSize=1000`,
      {
        headers: this.headers(),
        signal,
      },
    );
    const body = (await response.json()) as {
      models?: {
        name: string;
        displayName?: string;
        inputTokenLimit?: number;
        supportedGenerationMethods?: string[];
      }[];
    };
    return (body.models ?? [])
      .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
      .map((model) => {
        const id = model.name.replace(/^models\//, '');
        return {
          provider: this.provider,
          id,
          label: model.displayName ?? id,
          ...(model.inputTokenLimit ? { contextTokens: model.inputTokenLimit } : {}),
        };
      });
  }

  async *stream(chat: ChatRequest, signal?: AbortSignal): AsyncIterable<StreamEvent> {
    const system = chat.messages.filter((message) => message.role === 'system');
    const url = `${this.baseUrl}/v1beta/models/${encodeURIComponent(chat.model)}:streamGenerateContent?alt=sse`;
    const response = await request(this.provider, this.fetch, url, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        contents: chat.messages
          .filter((message) => message.role !== 'system')
          .map((message) => ({
            role: message.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: message.content }],
          })),
        ...(system.length
          ? { systemInstruction: { parts: system.map((message) => ({ text: message.content })) } }
          : {}),
        generationConfig: {
          ...(chat.maxTokens ? { maxOutputTokens: chat.maxTokens } : {}),
          ...(chat.temperature === undefined ? {} : { temperature: chat.temperature }),
        },
      }),
      signal,
    });
    const usage = { inputTokens: 0, outputTokens: 0 };
    let finish: FinishReason | undefined;
    for await (const message of readSse(response.body!)) {
      const chunk = parseJson(this.provider, message.data) as GeminiChunk;
      if (chunk.error) {
        throw new ProviderError(
          this.provider,
          'unavailable',
          chunk.error.message ?? 'Stream error',
        );
      }
      if (chunk.promptFeedback?.blockReason) finish = 'content_filter';
      const candidate = chunk.candidates?.[0];
      for (const part of candidate?.content?.parts ?? []) {
        if (part.text) yield { type: 'delta', text: part.text };
      }
      if (candidate?.finishReason) finish = finishReason(candidate.finishReason);
      if (chunk.usageMetadata) {
        usage.inputTokens = chunk.usageMetadata.promptTokenCount ?? 0;
        usage.outputTokens = chunk.usageMetadata.candidatesTokenCount ?? 0;
      }
    }
    if (!finish) throw new ProviderError(this.provider, 'protocol', 'Stream ended early');
    yield { type: 'done', finishReason: finish, usage };
  }
}
