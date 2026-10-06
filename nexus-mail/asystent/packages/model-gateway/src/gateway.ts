import { type Chunk, type ModelRequest, type ProviderAdapter, ProviderError } from './types.js';

/** What the gateway reports about each call, for metrics — never the content. */
export interface CallRecord {
  provider: string;
  outcome: 'ok' | 'failed' | 'skipped';
  status?: number;
}

/**
 * Streams from the first provider that answers. A provider that fails before its first chunk with a
 * retryable error hands over to the next one; once text has been sent, a failure ends the answer
 * (two models are never stitched into one reply).
 */
export class ModelGateway {
  constructor(
    private readonly providers: readonly ProviderAdapter[],
    private readonly record: (call: CallRecord) => void = () => undefined,
  ) {
    if (providers.length === 0) throw new Error('at least one model provider is required');
  }

  /** The providers the gateway may use, optionally only the local one (organization policy). */
  restrictedTo(ids: readonly string[]): ModelGateway {
    const allowed = this.providers.filter((provider) => ids.includes(provider.id));
    return new ModelGateway(allowed, this.record);
  }

  async *stream(request: ModelRequest): AsyncGenerator<Chunk & { provider?: string }> {
    let lastError: unknown = null;
    for (const provider of this.providers) {
      let started = false;
      try {
        for await (const chunk of provider.stream(request)) {
          if (!started) {
            started = true;
            yield { ...chunk, provider: provider.id };
          } else {
            yield chunk;
          }
        }
        this.record({ provider: provider.id, outcome: 'ok' });
        return;
      } catch (error) {
        const status = error instanceof ProviderError ? error.status : undefined;
        this.record({
          provider: provider.id,
          outcome: 'failed',
          ...(status !== undefined ? { status } : {}),
        });
        if (started || !(error instanceof ProviderError) || !error.retryable) throw error;
        lastError = error;
      }
    }
    throw lastError;
  }
}
