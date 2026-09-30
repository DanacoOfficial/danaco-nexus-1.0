import createClient from 'openapi-fetch';
import type { paths } from './schema';

/** RFC 9457 Problem Details returned by every Nexus service. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  errors?: { pointer: string; detail: string }[];
}

export class ApiError extends Error {
  constructor(readonly problem: Problem) {
    super(problem.detail ?? problem.title);
    this.name = 'ApiError';
  }
  get code(): string {
    return this.problem.code;
  }
  /** Validation message for a JSON pointer such as "/email". */
  field(pointer: string): string | undefined {
    return this.problem.errors?.find((e) => e.pointer === pointer)?.detail;
  }
}

export interface Tokens {
  accessToken: string;
  csrfToken: string;
}

/** Problem Details for failures that never reached the API (network down, proxy error page). */
function transportProblem(status: number): Problem {
  return { type: 'about:blank', title: 'Service unavailable', status, code: 'network_error' };
}

function isProblem(value: unknown): value is Problem {
  return typeof value === 'object' && value !== null && 'code' in value && 'status' in value;
}

/**
 * Typed API client generated from the Nexus Account OpenAPI contract. The access token lives only
 * in memory; the refresh token is an HttpOnly cookie, rotated through /v1/auth/refresh with the
 * CSRF token bound to it. A request answered with 401 is retried once after a refresh.
 */
export function createApi(options: { baseUrl?: string; fetch?: typeof fetch } = {}) {
  const baseFetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const state: { accessToken?: string | undefined; csrfToken?: string | undefined } = {};
  let refreshing: Promise<boolean> | undefined;

  const send = (request: Request) => {
    const headers = new Headers(request.headers);
    if (state.accessToken) headers.set('authorization', `Bearer ${state.accessToken}`);
    if (state.csrfToken) headers.set('x-csrf-token', state.csrfToken);
    return baseFetch(new Request(request, { headers, credentials: 'include' }));
  };

  async function refresh(): Promise<boolean> {
    refreshing ??= (async () => {
      try {
        const response = await send(
          new Request(`${options.baseUrl ?? ''}/v1/auth/refresh`, { method: 'POST' }),
        );
        if (!response.ok) {
          state.accessToken = undefined;
          return false;
        }
        const body = (await response.json()) as Tokens;
        state.accessToken = body.accessToken;
        state.csrfToken = body.csrfToken;
        return true;
      } catch {
        return false;
      } finally {
        refreshing = undefined;
      }
    })();
    return refreshing;
  }

  const authenticatedFetch = async (input: Request): Promise<Response> => {
    const retry = input.clone();
    const response = await send(input);
    const isAuthEndpoint = new URL(input.url).pathname.startsWith('/v1/auth/');
    if (response.status === 401 && state.csrfToken && !isAuthEndpoint && (await refresh())) {
      return send(retry);
    }
    return response;
  };

  const client = createClient<paths>({
    baseUrl: options.baseUrl ?? globalThis.location.origin,
    fetch: authenticatedFetch,
  });

  return {
    client,
    refresh,
    get signedIn() {
      return state.accessToken !== undefined;
    },
    adopt(tokens: Partial<Tokens>) {
      if (tokens.accessToken !== undefined) state.accessToken = tokens.accessToken;
      if (tokens.csrfToken !== undefined) state.csrfToken = tokens.csrfToken;
    },
    forget() {
      state.accessToken = undefined;
      state.csrfToken = undefined;
    },
  };
}

export type Api = ReturnType<typeof createApi>;

/**
 * Awaits a client call and returns the body of a successful response; every failure — Problem
 * Details, a non-JSON error page or a network error — becomes an ApiError.
 */
export async function call<T>(
  pending: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result;
  try {
    result = await pending;
  } catch {
    throw new ApiError(transportProblem(0));
  }
  if (result.response.ok) return result.data as T;
  throw new ApiError(
    isProblem(result.error) ? result.error : transportProblem(result.response.status),
  );
}
