import { ProviderError } from './types.js';

/**
 * POSTs a JSON request to a provider and returns the streaming body. Transport failures become
 * retryable `ProviderError`s with status 0; the provider's error text is not echoed (it may quote input).
 */
export async function postStream(
  provider: string,
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal: AbortSignal | undefined,
): Promise<ReadableStream<Uint8Array>> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ProviderError(provider, 0, `${provider}: connection failed`);
  }
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new ProviderError(provider, response.status, `${provider}: HTTP ${response.status}`);
  }
  return response.body;
}

/** Secret of a provider, read from the environment variable its configuration names. */
export function secret(environment: Record<string, string | undefined>, name: string): string {
  const value = environment[name];
  if (!value) throw new Error(`environment variable ${name} is empty`);
  return value;
}
