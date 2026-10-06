import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { createApi } from '../src/api/client';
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
    {
      status,
      headers: { 'content-type': 'application/problem+json' },
    },
  );

export const ME = {
  id: '01890000-0000-7000-8000-000000000001',
  email: 'ada@example.test',
  emailVerified: true,
  displayName: 'Ada Lovelace',
  locale: 'en',
  avatarFileId: null,
  hasPassword: true,
  status: 'active',
  deletionScheduledAt: null,
  createdAt: '2026-09-01T10:00:00.000Z',
  plan: 'free',
  mfa: { totp: false, passkeys: 0, backupCodesRemaining: 0 },
};

/**
 * In-memory stand-in for the Nexus Account API. Routes are "METHOD /path"; every request is
 * recorded so tests can assert what the portal sent.
 */
export class FakeApi {
  readonly requests: { method: string; path: string; body: unknown; headers: Headers }[] = [];
  private readonly routes = new Map<string, Handler>();
  me: Record<string, unknown> = structuredClone(ME);
  signedIn = true;

  constructor() {
    this.on('GET /v1/auth/session', () =>
      json(this.signedIn ? { signedIn: true, csrfToken: 'csrf-1' } : { signedIn: false }),
    );
    this.on('POST /v1/auth/refresh', () =>
      this.signedIn
        ? json({
            status: 'authenticated',
            accessToken: 'access-1',
            expiresIn: 900,
            csrfToken: 'csrf-1',
            accountId: ME.id,
          })
        : problem('no_session', 401),
    );
    this.on('GET /v1/me', () => json(this.me));
    this.on('POST /v1/auth/logout', () => new Response(null, { status: 204 }));
    this.on('GET /v1/auth/providers', () => json({ providers: [] }));
    this.on('GET /v1/me/sync', () => json({ types: [] }));
  }

  on(route: string, handler: Handler): this {
    this.routes.set(route, handler);
    return this;
  }

  last(route: string) {
    const [method, path] = route.split(' ');
    return this.requests.filter((r) => r.method === method && r.path === path).at(-1);
  }

  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const text = request.method === 'GET' ? '' : await request.clone().text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = request.headers.get('content-type')?.includes('multipart') ? 'multipart' : text;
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

// Tests assert English copy regardless of the host's browser language.
Object.defineProperty(navigator, 'languages', { value: ['en-US'], configurable: true });

export function renderApp(fake: FakeApi, path = '/') {
  const api = createApi({ baseUrl: 'http://portal.test', fetch: fake.fetch as typeof fetch });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(<App api={api} router={router} />);
  return { ...view, router, api };
}
