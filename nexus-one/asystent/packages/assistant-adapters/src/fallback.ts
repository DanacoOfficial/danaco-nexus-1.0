import { type Adapter, type ChatRequest, ProviderError, type StreamEvent } from './types.js';

export interface Candidate {
  adapter: Adapter;
  model: string;
}

export type GatewayEvent =
  { type: 'meta'; provider: Adapter['provider']; model: string; attempt: number } | StreamEvent;

export interface FallbackOptions {
  /** Limit for one attempt, from request to the last token. */
  timeoutMs: number;
  signal?: AbortSignal;
  onFailure?: (candidate: Candidate, error: ProviderError) => void;
}

/**
 * Streams from the first candidate that answers. A retryable failure moves to the next candidate
 * only while no text has been streamed: after the first delta a switch would duplicate or mix
 * answers, so the error is reported instead (ADR-0025).
 */
export async function* streamWithFallback(
  candidates: Candidate[],
  chat: Omit<ChatRequest, 'model'>,
  options: FallbackOptions,
): AsyncIterable<GatewayEvent> {
  if (!candidates.length) throw new RangeError('No model candidates');
  let lastError: ProviderError | undefined;
  for (const [attempt, candidate] of candidates.entries()) {
    const timeout = AbortSignal.timeout(options.timeoutMs);
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
    let streamed = false;
    try {
      yield { type: 'meta', provider: candidate.adapter.provider, model: candidate.model, attempt };
      for await (const event of candidate.adapter.stream(
        { ...chat, model: candidate.model },
        signal,
      )) {
        if (event.type === 'delta') streamed = true;
        yield event;
      }
      return;
    } catch (error) {
      if (options.signal?.aborted) throw error;
      const failure =
        error instanceof ProviderError
          ? error
          : timeout.aborted
            ? new ProviderError(
                candidate.adapter.provider,
                'timeout',
                'The model did not finish in time',
              )
            : new ProviderError(candidate.adapter.provider, 'protocol', String(error));
      options.onFailure?.(candidate, failure);
      if (streamed || !failure.retryable) throw failure;
      lastError = failure;
    }
  }
  throw lastError!;
}
