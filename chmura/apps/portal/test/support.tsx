import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { createCloudApi } from '../src/api/client';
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
    { status },
  );

export const ROOT = '01890000-0000-7000-8000-000000000000';
export const node = (overrides: Record<string, unknown> = {}) => ({
  id: '01890000-0000-7000-8000-00000000000f',
  parentId: ROOT,
  kind: 'file',
  name: 'report.pdf',
  size: 2048,
  mimeType: 'application/pdf',
  scanStatus: 'clean',
  trashedAt: null,
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '2026-09-02T10:00:00.000Z',
  ...overrides,
});
export const rootNode = node({
  id: ROOT,
  parentId: null,
  kind: 'folder',
  name: '',
  size: 0,
  mimeType: null,
  scanStatus: null,
});

/** Stand-in for the Account session endpoints and the Cloud API behind /cloud-api. */
export class FakeApi {
  readonly requests: { method: string; path: string; body: unknown; headers: Headers }[] = [];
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
        accessToken: `cloud-token-${this.exchanges}`,
        expiresIn: 600,
        audience: 'cloud',
      });
    });
    this.on('POST /v1/auth/logout', () => new Response(null, { status: 204 }));
    this.on('GET /cloud-api/v1/nodes/root', () => json(rootNode));
    this.on('GET /cloud-api/v1/usage', () =>
      json({
        plan: 'free',
        bytesUsed: 1024 ** 3,
        bytesReserved: 0,
        quotaBytes: 5 * 1024 ** 3,
        maxUploadBytes: 2 * 1024 ** 3,
      }),
    );
    this.on('GET /cloud-api/v1/nodes/{id}/children', () => json({ items: [] }));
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
    const text =
      request.method === 'GET' || request.method === 'HEAD' ? '' : await request.clone().text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = text;
    }
    this.requests.push({
      method: request.method,
      path: url.pathname,
      body,
      headers: request.headers,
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
  const api = createCloudApi({ fetch: fake.fetch as typeof fetch });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return { ...render(<App api={api} router={router} />), router, api };
}
