import { readSse } from '@nexus/assistant-adapters';
import createClient from 'openapi-fetch';
import type { paths as CloudPaths } from './api/cloud.js';
import type { Audience, BrowserBridge, ServiceConfig } from './browser-bridge.js';

/** Failure of a Nexus service call, carrying the RFC 9457 problem code. */
export class ServiceError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

async function problemOf(response: Response): Promise<ServiceError> {
  const body = (await response.json().catch(() => ({}))) as { code?: string; title?: string };
  return new ServiceError(
    body.code ?? 'http_error',
    response.status,
    body.title ?? response.statusText,
  );
}

/**
 * fetch for Nexus services with the signed-in account's token; a 401 fetches a fresh token once
 * (the browser's IdentityManager refreshes it).
 */
export function authorizedFetch(
  bridge: BrowserBridge,
  audience: Audience,
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
): typeof fetch {
  return async (input, init) => {
    const send = async () => {
      const request = new Request(input, init);
      request.headers.set('authorization', `Bearer ${await bridge.getAccessToken(audience)}`);
      return fetchImpl(request);
    };
    try {
      const response = await send();
      return response.status === 401 ? await send() : response;
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      if (error instanceof Error && error.name === 'AbortError') throw error;
      if (error instanceof Error && error.name === 'BridgeError') throw error;
      throw new ServiceError('network_error', 0, 'Service unreachable');
    }
  };
}

export function cloudClient(
  config: ServiceConfig,
  bridge: BrowserBridge,
  fetchImpl?: typeof fetch,
) {
  return createClient<CloudPaths>({
    baseUrl: config.cloudApi,
    fetch: authorizedFetch(bridge, 'cloud', fetchImpl),
  });
}

export async function unwrap<T>(
  pending: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const result = await pending;
  if (result.response.ok) return result.data as T;
  const error = (result.error ?? {}) as { code?: string; title?: string };
  throw new ServiceError(
    error.code ?? 'http_error',
    result.response.status,
    error.title ?? 'Request failed',
  );
}

export type StreamEvent =
  | {
      event: 'meta';
      data: { provider: string; model: string; attempt: number; conversationId?: string };
    }
  | { event: 'delta'; data: { text: string } }
  | { event: 'error'; data: { code: string; title: string; retryable: boolean } }
  | {
      event: 'done';
      data: { finishReason: string; usage: { inputTokens: number; outputTokens: number } };
    };

/** Streamed answer of the assistant API (docs/streaming.md in nexus-copilot). */
export async function* streamAnswer(
  fetchImpl: typeof fetch,
  url: string,
  body: unknown,
  signal: AbortSignal,
): AsyncIterable<StreamEvent> {
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw await problemOf(response);
  if (!response.body) throw new ServiceError('network_error', 0, 'Empty response');
  for await (const message of readSse(response.body)) {
    if (message.event)
      yield { event: message.event, data: JSON.parse(message.data) } as StreamEvent;
  }
}
