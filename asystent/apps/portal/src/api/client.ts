import { readSse } from '@nexus/assistant-adapters';
import createClient from 'openapi-fetch';
import type { paths } from './schema';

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
  field(pointer: string): string | undefined {
    return this.problem.errors?.find((e) => e.pointer === pointer)?.detail;
  }
}

function isProblem(value: unknown): value is Problem {
  return typeof value === 'object' && value !== null && 'code' in value && 'status' in value;
}

const transportProblem = (status: number): Problem => ({
  type: 'about:blank',
  title: 'Service unavailable',
  status,
  code: 'network_error',
});

/** Refresh the assistant token this long before it expires. */
const EARLY_REFRESH_MS = 30_000;

/**
 * Session of the assistant portal (ADR-0023). The portal shares its origin with the Account
 * portal, so the Account session cookie restores an Account token, which Account exchanges for an
 * assistant token of the same session. Tokens live only in memory.
 */
export function createAssistantApi(
  options: { fetch?: typeof fetch; apiBase?: string; now?: () => number } = {},
) {
  const baseFetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const now = options.now ?? Date.now;
  const origin = globalThis.location.origin;
  const state: { csrf?: string; account?: string; service?: string; expires: number } = {
    expires: 0,
  };
  let pending: Promise<string | undefined> | undefined;

  const accountCall = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (state.account) headers.set('authorization', `Bearer ${state.account}`);
    if (state.csrf) headers.set('x-csrf-token', state.csrf);
    return baseFetch(new Request(`${origin}${path}`, { ...init, headers, credentials: 'include' }));
  };

  async function refreshAccount(): Promise<boolean> {
    const response = await accountCall('/v1/auth/refresh', { method: 'POST' });
    if (!response.ok) return false;
    const body = (await response.json()) as { accessToken: string; csrfToken: string };
    state.account = body.accessToken;
    state.csrf = body.csrfToken;
    return true;
  }

  async function exchange(): Promise<string | undefined> {
    const request = () =>
      accountCall('/v1/auth/service-token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ audience: 'assistant' }),
      });
    let response = await request();
    if (response.status === 401 && (await refreshAccount())) response = await request();
    if (!response.ok) return undefined;
    const body = (await response.json()) as { accessToken: string; expiresIn: number };
    state.service = body.accessToken;
    state.expires = now() + body.expiresIn * 1000;
    return state.service;
  }

  /** A valid assistant token, exchanged again shortly before expiry; one exchange at a time. */
  async function token(force = false): Promise<string | undefined> {
    if (!force && state.service && now() < state.expires - EARLY_REFRESH_MS) return state.service;
    pending ??= exchange().finally(() => {
      pending = undefined;
    });
    return pending;
  }

  /** Restores the session from the Account cookie; false means "not signed in". */
  async function start(): Promise<boolean> {
    try {
      const response = await accountCall('/v1/auth/session');
      const session = (await response.json()) as { signedIn: boolean; csrfToken?: string };
      if (!session.signedIn || !session.csrfToken) return false;
      state.csrf = session.csrfToken;
      return (await refreshAccount()) && (await token(true)) !== undefined;
    } catch {
      return false;
    }
  }

  const authenticatedFetch = async (input: Request): Promise<Response> => {
    const retry = input.clone();
    const send = async (request: Request, value: string | undefined) => {
      const headers = new Headers(request.headers);
      if (value) headers.set('authorization', `Bearer ${value}`);
      return baseFetch(new Request(request, { headers }));
    };
    const response = await send(input, await token());
    if (response.status !== 401) return response;
    return send(retry, await token(true));
  };

  const client = createClient<paths>({
    baseUrl: `${origin}${options.apiBase ?? '/assistant-api'}`,
    fetch: authenticatedFetch,
  });

  return {
    client,
    start,
    async signOut() {
      await accountCall('/v1/auth/logout', { method: 'POST' }).catch(() => undefined);
      state.account = undefined;
      state.service = undefined;
      state.csrf = undefined;
    },
  };
}

export type AssistantApi = ReturnType<typeof createAssistantApi>;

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

/** One event of the stream as described by the contract (`text/event-stream` of POST /chat). */
export type StreamEvent =
  paths['/v1/assistant/chat']['post']['responses'][200]['content']['text/event-stream'];

/** Events of a streamed answer (docs/streaming.md); HTTP errors before the stream throw ApiError. */
export async function* answerEvents(
  pending: Promise<{
    data?: ReadableStream<Uint8Array> | null;
    error?: unknown;
    response: Response;
  }>,
): AsyncIterable<StreamEvent> {
  const body = await call(pending);
  if (!body) throw new ApiError(transportProblem(0));
  for await (const message of readSse(body)) {
    if (message.event) {
      yield { event: message.event, data: JSON.parse(message.data) } as StreamEvent;
    }
  }
}
