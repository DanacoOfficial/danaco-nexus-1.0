import { ConnectorError } from './types.js';

export type Fetch = typeof fetch;

const REQUEST_TIMEOUT_MS = 20_000;

/** Maps an HTTP status of a provider API to the connector's error codes. */
export function statusError(status: number): ConnectorError {
  if (status === 401) return new ConnectorError('auth', 'The provider rejected the access token.');
  if (status === 403) return new ConnectorError('auth', 'The provider denied access to the mailbox.');
  if (status === 404 || status === 410)
    return new ConnectorError('not-found', 'The provider has no such item.');
  if (status === 429) return new ConnectorError('rate-limited', 'The provider is limiting requests.');
  if (status >= 500) return new ConnectorError('unreachable', 'The provider is unavailable.');
  return new ConnectorError('protocol', `The provider answered HTTP ${status}.`);
}

export interface JsonRequest {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  token: string;
  body?: unknown;
  headers?: Record<string, string>;
}

/** One JSON call to a provider API; an empty answer (202, 204) yields null. */
export async function callJson<T>(fetchImpl: Fetch, url: string, request: JsonRequest): Promise<T | null> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: request.method ?? 'GET',
      headers: {
        authorization: `Bearer ${request.token}`,
        accept: 'application/json',
        ...(request.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...request.headers,
      },
      ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ConnectorError('unreachable', 'The provider did not answer.');
  }
  if (!response.ok) throw statusError(response.status);
  if (response.status === 202 || response.status === 204) return null;
  const text = await response.text();
  if (text === '') return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ConnectorError('protocol', 'The provider sent an answer that is not JSON.');
  }
}

/** Runs the tasks with at most `width` in flight, keeping the order of results. */
export async function inBatches<Item, Result>(
  items: readonly Item[],
  width: number,
  task: (item: Item) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = new Array<Result>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index] as Item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, worker));
  return results;
}
