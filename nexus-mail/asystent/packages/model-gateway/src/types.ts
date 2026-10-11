export type Role = 'system' | 'user' | 'assistant';

export interface Message {
  role: Role;
  content: string;
}

export interface ModelRequest {
  messages: Message[];
  /** Provider-specific model name; the adapter's configured default when omitted. */
  model?: string;
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  /** The person's Nexus Home access token for providers that act on their behalf (the Nexus assistant). */
  bearerToken?: string;
}

/** Normalized pieces of a streamed answer, the same for every provider. */
export type Chunk =
  | { type: 'text'; text: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number }
  | { type: 'done'; reason: 'stop' | 'length' | 'other' };

export interface ProviderAdapter {
  /** Name used in configuration and logs, e.g. `ollama`. */
  readonly id: string;
  stream(request: ModelRequest): AsyncIterable<Chunk>;
}

/** A provider failure; `retryable` failures let the gateway try the next provider. */
export class ProviderError extends Error {
  constructor(
    readonly provider: string,
    readonly status: number,
    message: string,
    readonly retryable: boolean = status === 429 || status >= 500 || status === 0,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export function finishReason(value: string | null | undefined): 'stop' | 'length' | 'other' {
  if (value === 'stop' || value === 'end_turn' || value === 'STOP' || value === 'stop_sequence')
    return 'stop';
  if (value === 'length' || value === 'max_tokens' || value === 'MAX_TOKENS') return 'length';
  return 'other';
}
