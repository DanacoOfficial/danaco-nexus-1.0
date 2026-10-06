import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { createAssistantApi } from '../src/api/client';
import { App, routes } from '../src/App';
import '../src/styles.css';

type Handler = (request: Request, url: URL) => Response | Promise<Response>;

export const json = (body: unknown, status = 200) => Response.json(body, { status });
export const problem = (code: string, status = 400, extra: Record<string, unknown> = {}) =>
  Response.json(
    {
      type: `https://docs.nexus-one.app/problems/${code}`,
      title: 'Problem',
      status,
      code,
      ...extra,
    },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );

/** An event stream as the gateway sends it; `hold` keeps it open until released. */
export function sse(
  events: [string, unknown][],
  options: { hold?: Promise<void>; signal?: AbortSignal } = {},
) {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(encoder.encode(': keep-alive\n\n'));
        for (const [index, [event, data]] of events.entries()) {
          if (options.hold && index === events.length - 1) {
            options.signal?.addEventListener('abort', () =>
              controller.error(new DOMException('aborted', 'AbortError')),
            );
            await options.hold;
          }
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        }
        controller.close();
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } },
  );
}

export const CONVERSATION = '01890000-0000-7000-8000-0000000000c1';
export const conversation = (overrides: Record<string, unknown> = {}) => ({
  id: CONVERSATION,
  title: 'Trip plans',
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '2026-09-02T10:00:00.000Z',
  ...overrides,
});
export const message = (overrides: Record<string, unknown> = {}) => ({
  id: '01890000-0000-7000-8000-0000000000a1',
  role: 'user',
  content: 'Where should we go?',
  provider: null,
  model: null,
  inputTokens: null,
  outputTokens: null,
  finishReason: null,
  createdAt: '2026-09-01T10:00:00.000Z',
  ...overrides,
});
export const MODEL = {
  id: 'nexus:ollama:qwen2.5:0.5b',
  provider: 'ollama',
  model: 'qwen2.5:0.5b',
  label: 'qwen2.5:0.5b',
  source: 'nexus',
};

/** Stand-in for the Account session endpoints and the assistant API behind /assistant-api. */
export class FakeApi {
  readonly requests: {
    method: string;
    path: string;
    body: unknown;
    headers: Headers;
    url: URL;
    signal: AbortSignal;
  }[] = [];
  private readonly routes = new Map<string, Handler>();
  signedIn = true;
  exchanges = 0;

  constructor() {
    this.on('GET /v1/auth/session', () =>
      json(this.signedIn ? { signedIn: true, csrfToken: 'csrf' } : { signedIn: false }),
    );
    this.on('POST /v1/auth/refresh', () =>
      this.signedIn
        ? json({ accessToken: 'account-token', csrfToken: 'csrf' })
        : problem('no_session', 401),
    );
    this.on('POST /v1/auth/service-token', () => {
      this.exchanges += 1;
      return json({
        accessToken: `assistant-token-${this.exchanges}`,
        expiresIn: 600,
        audience: 'assistant',
      });
    });
    this.on('POST /v1/auth/logout', () => new Response(null, { status: 204 }));
    this.on('GET /assistant-api/v1/assistant/conversations', () =>
      json({ items: [], nextCursor: null }),
    );
    this.on('GET /assistant-api/v1/assistant/usage', () =>
      json({
        period: '2026-09-01',
        tokens: 1200,
        requests: 3,
        ownKeyTokens: 40,
        monthlyTokenLimit: 100000,
        requestsPerMinute: 10,
      }),
    );
    this.on('GET /assistant-api/v1/assistant/models', () =>
      json({ items: [MODEL], unavailableKeys: [] }),
    );
    this.on('GET /assistant-api/v1/assistant/provider-keys', () => json({ items: [] }));
  }

  on(route: string, handler: Handler): this {
    this.routes.set(route, handler);
    return this;
  }

  last(route: string) {
    const [method, path] = route.split(' ');
    return this.requests
      .filter(
        (r) =>
          r.method === method &&
          new RegExp(`^${path!.replace(/\{[^}]+\}/g, '[^/]+')}$`).test(r.path),
      )
      .at(-1);
  }

  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const type = request.headers.get('content-type') ?? '';
    let body: unknown;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      if (type.includes('json')) {
        const text = await request.clone().text();
        body = text ? JSON.parse(text) : undefined;
      } else {
        body = await request.clone().blob();
      }
    }
    this.requests.push({
      method: request.method,
      path: url.pathname,
      body,
      headers: request.headers,
      url,
      signal: request.signal,
    });
    const handler =
      this.routes.get(`${request.method} ${url.pathname}`) ??
      [...this.routes].find(([route]) => {
        const [method, pattern] = route.split(' ');
        return (
          method === request.method &&
          new RegExp(`^${pattern!.replace(/\{[^}]+\}/g, '[^/]+')}$`).test(url.pathname)
        );
      })?.[1];
    if (!handler) return problem('not_found', 404);
    return handler(request, url);
  };
}

Object.defineProperty(navigator, 'languages', { value: ['en-US'], configurable: true });

export function renderApp(fake: FakeApi, path = '/') {
  const api = createAssistantApi({ fetch: fake.fetch as typeof fetch });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return { ...render(<App api={api} router={router} />), router, api };
}
