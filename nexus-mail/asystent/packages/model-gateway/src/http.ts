import { ProviderError } from './types.js';

export const RESPONSE_TIMEOUT_MS = 30_000;

/**
 * POSTs a JSON request and returns the streaming body. Transport failures and no headers within
 * `timeoutMs` are retryable `ProviderError`s (status 0); provider error text is not echoed.
 */
export async function postStream(
  provider: string,
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal: AbortSignal | undefined,
  timeoutMs: number = RESPONSE_TIMEOUT_MS,
): Promise<ReadableStream<Uint8Array>> {
  const timeout = new AbortController();
  const timer = setTimeout(() => {
    timeout.abort();
  }, timeoutMs);
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ProviderError(provider, 0, `${provider}: connection failed`);
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new ProviderError(provider, response.status, `${provider}: HTTP ${response.status}`);
  }
  return response.body;
}

/** Secret read from the environment variable the provider configuration names. */
export function secret(environment: Record<string, string | undefined>, name: string): string {
  const value = environment[name];
  if (!value) throw new Error(`environment variable ${name} is empty`);
  return value;
}
