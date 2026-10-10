import { describe, expect, it } from 'vitest';
import { postStream, secret } from './http.js';
import { fakeFetch, streamResponse } from './test-support/streams.js';
import { ProviderError } from './types.js';

describe('postStream', () => {
  it('returns the body of a successful response', async () => {
    const { fetch, requests } = fakeFetch(streamResponse('data: x\n\n'));
    const body = await postStream('p', fetch, 'https://p/x', { a: 'b' }, { q: 1 }, undefined);
    expect(body).toBeInstanceOf(ReadableStream);
    expect(requests[0]?.headers.get('content-type')).toBe('application/json');
    expect(requests[0]?.headers.get('a')).toBe('b');
  });

  it('maps HTTP errors to provider errors, retrying only rate limits and server errors', async () => {
    const failure = async (status: number) =>
      postStream(
        'p',
        fakeFetch(new Response('secret prompt echoed', { status })).fetch,
        'u',
        {},
        {},
        undefined,
      ).catch((error: unknown) => error as ProviderError);
    expect(await failure(429)).toMatchObject({ status: 429, retryable: true, message: 'p: HTTP 429' });
    expect(await failure(503)).toMatchObject({ retryable: true });
    expect(await failure(400)).toMatchObject({ retryable: false });
    const empty = await postStream(
      'p',
      fakeFetch(new Response(null, { status: 200 })).fetch,
      'u',
      {},
      {},
      undefined,
    ).catch((error: unknown) => error as ProviderError);
    expect(empty).toMatchObject({ status: 200, retryable: false });
  });

  it('treats a transport failure as retryable but lets a cancellation through', async () => {
    const lost = await postStream(
      'p',
      fakeFetch(new TypeError('fetch failed')).fetch,
      'u',
      {},
      {},
      undefined,
    ).catch((error: unknown) => error as ProviderError);
    expect(lost).toMatchObject({ status: 0, retryable: true });
    const controller = new AbortController();
    controller.abort();
    const abort = new DOMException('aborted', 'AbortError');
    await expect(postStream('p', fakeFetch(abort).fetch, 'u', {}, {}, controller.signal)).rejects.toBe(abort);
  });

  it('gives up on a provider that sends no headers in time, so the next one can answer', async () => {
    const silent: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'));
        });
      });
    const caller = new AbortController();
    const failure = await postStream('p', silent, 'u', {}, {}, caller.signal, 5).catch(
      (error: unknown) => error as ProviderError,
    );
    expect(failure).toMatchObject({ status: 0, retryable: true, message: 'p: connection failed' });
    expect(caller.signal.aborted).toBe(false);
  });
});

describe('secret', () => {
  it('reads the named variable and refuses an empty one', () => {
    expect(secret({ KEY: 'v' }, 'KEY')).toBe('v');
    expect(() => secret({}, 'KEY')).toThrow('KEY');
  });
});
