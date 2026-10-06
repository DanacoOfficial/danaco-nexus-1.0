import { type Fetch, type Provider, ProviderError, type ProviderErrorKind } from './types.js';

export interface SseMessage {
  event?: string;
  data: string;
}

async function* lines(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index: number;
      while ((index = buffer.search(/\r?\n/)) >= 0) {
        yield buffer.slice(0, index);
        buffer = buffer.slice(buffer[index] === '\r' ? index + 2 : index + 1);
      }
    }
    if (buffer) yield buffer;
  } finally {
    reader.releaseLock();
  }
}

/** Server-sent events (WHATWG HTML §9.2) as used by OpenAI, Anthropic, Gemini and OpenRouter. */
export async function* readSse(body: ReadableStream<Uint8Array>): AsyncIterable<SseMessage> {
  let event: string | undefined;
  let data: string[] = [];
  for await (const line of lines(body)) {
    if (line === '') {
      if (data.length) yield { event, data: data.join('\n') };
      event = undefined;
      data = [];
      continue;
    }
    if (line.startsWith(':')) continue;
    const colon = line.indexOf(':');
    const field = colon < 0 ? line : line.slice(0, colon);
    const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'event') event = value;
    else if (field === 'data') data.push(value);
  }
  if (data.length) yield { event, data: data.join('\n') };
}

/** Newline-delimited JSON (Ollama). */
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncIterable<unknown> {
  for await (const line of lines(body)) {
    if (line.trim()) yield JSON.parse(line);
  }
}

function kindForStatus(status: number, body: string): ProviderErrorKind {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 404) return 'model_not_found';
  if (status === 402 || /insufficient_quota|billing|credit/i.test(body)) return 'quota_exceeded';
  if (status === 429) return 'rate_limited';
  if (status === 408 || status === 504) return 'timeout';
  if (status >= 500) return 'unavailable';
  return 'bad_request';
}

function retryAfter(response: Response): number | undefined {
  const value = response.headers.get('retry-after');
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds));
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

/** Performs a provider request and maps transport and HTTP failures to ProviderError. */
export async function request(
  provider: Provider,
  fetchImpl: Fetch,
  url: string,
  init: RequestInit,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetchImpl(url, init);
  } catch (error) {
    if (init.signal?.aborted) throw error;
    const timeout = error instanceof Error && error.name === 'TimeoutError';
    throw new ProviderError(
      provider,
      timeout ? 'timeout' : 'unavailable',
      `${provider} is not reachable`,
    );
  }
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new ProviderError(
      provider,
      kindForStatus(response.status, body),
      `${provider} responded with HTTP ${response.status}`,
      response.status,
      retryAfter(response),
    );
  }
  if (!response.body) throw new ProviderError(provider, 'protocol', `${provider} sent no body`);
  return response;
}

export function parseJson(provider: Provider, data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    throw new ProviderError(provider, 'protocol', `${provider} sent malformed JSON`);
  }
}

export function trimSlash(url: string): string {
  // A loop instead of /\/+$/, which backtracks polynomially on long runs of slashes.
  let end = url.length;
  while (end > 0 && url.charCodeAt(end - 1) === 0x2f) end--;
  return url.slice(0, end);
}
