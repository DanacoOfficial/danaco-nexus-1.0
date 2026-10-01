import type { Audience, BrowserBridge } from './browser-bridge.js';

/** Failure of a Nexus service call, carrying the service's error code. */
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
 * fetch for Nexus services with the signed-in account's token. A 401 hands the refused token back
 * to the browser, which drops it and issues a new one, and the request is sent once more.
 */
export function authorizedFetch(
  bridge: BrowserBridge,
  audience: Audience,
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
): typeof fetch {
  return async (input, init) => {
    const send = async (rejected?: string) => {
      const token = await bridge.getAccessToken(audience, rejected);
      const request = new Request(input, init);
      request.headers.set('authorization', `Bearer ${token}`);
      return { token, response: await fetchImpl(request) };
    };
    try {
      const first = await send();
      return first.response.status === 401 ? (await send(first.token)).response : first.response;
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      if (error instanceof Error && error.name === 'AbortError') throw error;
      if (error instanceof Error && error.name === 'BridgeError') throw error;
      throw new ServiceError('network_error', 0, 'Service unreachable');
    }
  };
}
