import { ProviderError } from './types.js';

/** Lines of a byte stream, decoded as UTF-8 across chunk boundaries. */
export async function* lines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let end = buffer.indexOf('\n');
    while (end !== -1) {
      yield buffer.slice(0, end).replace(/\r$/, '');
      buffer = buffer.slice(end + 1);
      end = buffer.indexOf('\n');
    }
  }
  buffer += decoder.decode();
  if (buffer) yield buffer;
}

export interface ServerSentEvent {
  event: string;
  data: string;
}

/** Server-sent events (the `event` and `data` fields; comments and ids are ignored). */
export async function* serverSentEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ServerSentEvent> {
  let event = 'message';
  let data: string[] = [];
  for await (const line of lines(body)) {
    if (line === '') {
      if (data.length > 0) yield { event, data: data.join('\n') };
      event = 'message';
      data = [];
    } else if (line.startsWith('data:')) {
      data.push(line.slice(5).replace(/^ /, ''));
    } else if (line.startsWith('event:')) {
      event = line.slice(6).trim();
    }
  }
  if (data.length > 0) yield { event, data: data.join('\n') };
}

/**
 * One JSON value of a provider stream; malformed data is a provider failure (retryable before the first
 * chunk), not a programming error, and its text is not echoed.
 */
export function parseJson(provider: string, text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ProviderError(provider, 502, `${provider}: malformed stream`);
  }
}

/** Newline-delimited JSON objects (Ollama). */
export async function* jsonLines(provider: string, body: ReadableStream<Uint8Array>): AsyncGenerator {
  for await (const line of lines(body)) {
    if (line.trim()) yield parseJson(provider, line);
  }
}
