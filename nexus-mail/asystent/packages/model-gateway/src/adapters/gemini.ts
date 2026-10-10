import { postStream } from '../http.js';
import { parseJson, serverSentEvents } from '../streams.js';
import {
  type Chunk,
  finishReason,
  type ModelRequest,
  type ProviderAdapter,
  ProviderError,
} from '../types.js';

export interface GeminiOptions {
  baseUrl?: string;
  apiKey: string;
  model: string;
  fetch?: typeof fetch;
}

interface GeminiChunk {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { message?: string };
}

/** Gemini `streamGenerateContent` as server-sent events; the assistant role is called `model`. */
export class GeminiAdapter implements ProviderAdapter {
  readonly id = 'gemini';

  constructor(private readonly options: GeminiOptions) {}

  async *stream(request: ModelRequest): AsyncGenerator<Chunk> {
    const system = request.messages
      .filter((message) => message.role === 'system')
      .map((message) => ({ text: message.content }));
    const base = (this.options.baseUrl ?? 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
    const model = encodeURIComponent(request.model ?? this.options.model);
    const body = await postStream(
      this.id,
      this.options.fetch ?? fetch,
      `${base}/v1beta/models/${model}:streamGenerateContent?alt=sse`,
      { 'x-goog-api-key': this.options.apiKey },
      {
        contents: request.messages
          .filter((message) => message.role !== 'system')
          .map((message) => ({
            role: message.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: message.content }],
          })),
        ...(system.length > 0 ? { systemInstruction: { parts: system } } : {}),
        generationConfig: {
          ...(request.maxTokens !== undefined ? { maxOutputTokens: request.maxTokens } : {}),
          ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
        },
      },
      request.signal,
    );
    let reason: 'stop' | 'length' | 'other' = 'other';
    let usage: Chunk | null = null;
    for await (const event of serverSentEvents(body)) {
      const data = parseJson(this.id, event.data) as GeminiChunk;
      if (data.error) throw new ProviderError(this.id, 502, `${this.id}: stream error`);
      const candidate = data.candidates?.[0];
      for (const part of candidate?.content?.parts ?? [])
        if (part.text) yield { type: 'text', text: part.text };
      if (candidate?.finishReason) reason = finishReason(candidate.finishReason);
      if (data.usageMetadata)
        usage = {
          type: 'usage',
          inputTokens: data.usageMetadata.promptTokenCount ?? 0,
          outputTokens: data.usageMetadata.candidatesTokenCount ?? 0,
        };
    }
    if (usage) yield usage;
    yield { type: 'done', reason };
  }
}
