// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/http.ts
// Responsibility:   Implements http.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { ConnectorError } from './types.js';

export type Fetch = typeof fetch;

const REQUEST_TIMEOUT_MS = 20_000;

/** Reasons providers give in a 403 when the caller is only asking too often or has used up a quota. */
const RATE_LIMIT_REASON =
  /rateLimitExceeded|userRateLimitExceeded|dailyLimitExceeded|quotaExceeded|RESOURCE_EXHAUSTED|too many requests|throttl|ErrorQuotaExceeded/i;

/**
 * Maps an HTTP status of a provider API to the connector's error codes. The body tells a 403 for a request limit
 * (the access is intact, try later) from a 403 for withdrawn access.
 */
export function statusError(status: number, body = ''): ConnectorError {
  if (status === 401) return new ConnectorError('auth', 'The provider rejected the access token.', 401);
  if (status === 403) {
    if (RATE_LIMIT_REASON.test(body))
      return new ConnectorError('rate-limited', 'The provider is limiting requests.', 403);
    return new ConnectorError('auth', 'The provider denied access to the mailbox.', 403);
  }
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
  if (!response.ok) {
    const reason = response.status === 403 ? await response.text().catch(() => '') : '';
    throw statusError(response.status, reason.slice(0, 2000));
  }
  if (response.status === 202 || response.status === 204) return null;
  const text = await response.text();
  if (text === '') return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ConnectorError('protocol', 'The provider sent an answer that is not JSON.');
  }
}

/** Hands out an access token; `true` asks for a freshly refreshed one instead of the cached one. */
export type AccessTokenSource = (refresh?: boolean) => Promise<string>;

/** Runs a call; when the provider answers 401 the token is refreshed once and the call repeated. */
export async function withRefreshedToken<T>(
  accessToken: AccessTokenSource,
  call: (token: string) => Promise<T>,
): Promise<T> {
  try {
    return await call(await accessToken());
  } catch (error) {
    if (!(error instanceof ConnectorError) || error.status !== 401) throw error;
    return call(await accessToken(true));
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
