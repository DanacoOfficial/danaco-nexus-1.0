import { describe, expect, it } from 'vitest';
import { ApiError, call, createApi } from '../src/api/client';
import { FakeApi, json, problem } from './support';

const api = (fake: FakeApi) =>
  createApi({ baseUrl: 'http://portal.test', fetch: fake.fetch as typeof fetch });

describe('API client', () => {
  it('sends the access token and CSRF token it was given', async () => {
    const fake = new FakeApi();
    const client = api(fake);
    expect(client.signedIn).toBe(false);
    client.adopt({ accessToken: 'a1', csrfToken: 'c1' });
    expect(client.signedIn).toBe(true);
    await call(client.client.GET('/v1/me'));
    const sent = fake.last('GET /v1/me')!;
    expect(sent.headers.get('authorization')).toBe('Bearer a1');
    expect(sent.headers.get('x-csrf-token')).toBe('c1');
    client.forget();
    expect(client.signedIn).toBe(false);
  });

  it('refreshes once on 401 and retries the original request with its body', async () => {
    const fake = new FakeApi();
    let calls = 0;
    fake.on('PATCH /v1/me', async (request) => {
      calls += 1;
      if (request.headers.get('authorization') !== 'Bearer access-1')
        return problem('token_expired', 401);
      return json({ ...fake.me, ...(await request.json()) });
    });
    const client = api(fake);
    client.adopt({ accessToken: 'stale', csrfToken: 'csrf-1' });
    const result = await call(client.client.PATCH('/v1/me', { body: { displayName: 'Grace' } }));
    expect(result.displayName).toBe('Grace');
    expect(calls).toBe(2);
    expect(fake.requests.filter((r) => r.path === '/v1/auth/refresh')).toHaveLength(1);
  });

  it('shares one refresh between concurrent requests and gives up when it fails', async () => {
    const fake = new FakeApi();
    fake.signedIn = false;
    fake.on('GET /v1/me', () => problem('token_expired', 401));
    const client = api(fake);
    client.adopt({ accessToken: 'stale', csrfToken: 'csrf-1' });
    const results = await Promise.allSettled([
      call(client.client.GET('/v1/me')),
      call(client.client.GET('/v1/me')),
    ]);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    expect(fake.requests.filter((r) => r.path === '/v1/auth/refresh')).toHaveLength(1);
    expect(client.signedIn).toBe(false);
  });

  it('does not refresh without a CSRF token or for auth endpoints', async () => {
    const fake = new FakeApi();
    fake.on('GET /v1/me', () => problem('unauthenticated', 401));
    fake.on('POST /v1/auth/login', () => problem('invalid_credentials', 401));
    const client = api(fake);
    await expect(call(client.client.GET('/v1/me'))).rejects.toMatchObject({
      code: 'unauthenticated',
    });
    client.adopt({ csrfToken: 'c' });
    await expect(
      call(client.client.POST('/v1/auth/login', { body: { email: 'a@b.c', password: 'x' } })),
    ).rejects.toMatchObject({
      code: 'invalid_credentials',
    });
    expect(fake.requests.some((r) => r.path === '/v1/auth/refresh')).toBe(false);
  });

  it('turns Problem Details, error pages and network failures into ApiError', async () => {
    const fake = new FakeApi();
    fake.on('POST /v1/auth/register', () =>
      problem('validation_failed', 422, {
        errors: [{ pointer: '/email', detail: 'Invalid email' }],
      }),
    );
    fake.on(
      'GET /v1/plans',
      () =>
        new Response('<html>Bad gateway</html>', {
          status: 502,
          headers: { 'content-type': 'text/html' },
        }),
    );
    const client = api(fake);
    const error = await call(
      client.client.POST('/v1/auth/register', {
        body: { email: 'x', password: 'y', displayName: 'z' } as never,
      }),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).field('/email')).toBe('Invalid email');
    expect((error as ApiError).field('/password')).toBeUndefined();
    await expect(call(client.client.GET('/v1/plans'))).rejects.toMatchObject({
      code: 'network_error',
      problem: { status: 502 },
    });
    const offline = createApi({
      baseUrl: 'http://portal.test',
      fetch: (() => Promise.reject(new TypeError('offline'))) as typeof fetch,
    });
    await expect(call(offline.client.GET('/v1/plans'))).rejects.toMatchObject({
      code: 'network_error',
      problem: { status: 0 },
    });
    expect(await offline.refresh()).toBe(false);
  });

  it('defaults to the page origin and the global fetch', () => {
    expect(() => createApi()).not.toThrow();
  });
});
