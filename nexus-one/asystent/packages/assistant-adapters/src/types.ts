/** Provider identifiers; a new provider is a new adapter (PRD AI-01). */
export const PROVIDERS = ['openai', 'anthropic', 'gemini', 'ollama', 'openrouter'] as const;
export type Provider = (typeof PROVIDERS)[number];

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  /** Upper bound on generated tokens. */
  maxTokens?: number;
  temperature?: number;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export type FinishReason = 'stop' | 'length' | 'content_filter' | 'other';

/** Provider streams are normalised to text deltas followed by exactly one `done`. */
export type StreamEvent =
  { type: 'delta'; text: string } | { type: 'done'; finishReason: FinishReason; usage: Usage };

export interface ModelInfo {
  provider: Provider;
  id: string;
  label: string;
  contextTokens?: number;
}

export interface Adapter {
  readonly provider: Provider;
  listModels(signal?: AbortSignal): Promise<ModelInfo[]>;
  stream(request: ChatRequest, signal?: AbortSignal): AsyncIterable<StreamEvent>;
}

export type Fetch = typeof fetch;

export interface AdapterOptions {
  apiKey?: string;
  /** Base URL from deployment configuration only, never from end users (SSRF). */
  baseUrl?: string;
  fetch?: Fetch;
}

/**
 * One error taxonomy for every provider. `retryable` failures let the gateway fall back to the
 * next model as long as no text has been streamed yet.
 */
export type ProviderErrorKind =
  | 'unavailable'
  | 'rate_limited'
  | 'quota_exceeded'
  | 'unauthorized'
  | 'model_not_found'
  | 'bad_request'
  | 'timeout'
  | 'protocol';

const RETRYABLE: ReadonlySet<ProviderErrorKind> = new Set([
  'unavailable',
  'rate_limited',
  'timeout',
  'protocol',
]);

export class ProviderError extends Error {
  readonly retryable: boolean;

  constructor(
    readonly provider: Provider,
    readonly kind: ProviderErrorKind,
    message: string,
    readonly status?: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ProviderError';
    this.retryable = RETRYABLE.has(kind);
  }
}
