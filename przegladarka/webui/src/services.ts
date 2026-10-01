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
