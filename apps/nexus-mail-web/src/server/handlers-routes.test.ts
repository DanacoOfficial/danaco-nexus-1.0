// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/handlers-routes.test.ts
// Responsibility:   Implements handlers-routes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { SESSION_COOKIE } from '@nexus-mail/bff';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  limitRequest: vi.fn<(...args: unknown[]) => Promise<Response | null>>(),
  proxyJmap: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  proxyControlPlane: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  externalAccountCallback: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  renderEmail: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  proxyImage: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  proxyKeyDirectory: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  proxyFeed: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  ownerBooking: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  publicSlots: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  publicBook: vi.fn<(...args: unknown[]) => Promise<Response>>(),
  validImageLink: vi.fn<(...args: unknown[]) => boolean>(),
  store: { name: 'store' },
}));

vi.mock('@nexus-mail/bff', async (original) => ({
  ...(await original<typeof import('@nexus-mail/bff')>()),
  limitRequest: mocks.limitRequest,
}));
vi.mock('./proxy', () => ({ proxyJmap: mocks.proxyJmap }));
vi.mock('./control-plane', () => ({
  proxyControlPlane: mocks.proxyControlPlane,
  externalAccountCallback: mocks.externalAccountCallback,
}));
vi.mock('./render', async (original) => ({
  ...(await original<typeof import('./render')>()),
  renderEmail: mocks.renderEmail,
}));
vi.mock('./image-proxy', () => ({ proxyImage: mocks.proxyImage }));
vi.mock('./key-directory', () => ({ proxyKeyDirectory: mocks.proxyKeyDirectory }));
vi.mock('./feed-proxy', () => ({ proxyFeed: mocks.proxyFeed }));
vi.mock('./signed-image', () => ({ validImageLink: mocks.validImageLink }));
vi.mock('./booking-store', () => ({ bookingStore: () => mocks.store }));
vi.mock('./booking', async (original) => ({
  ...(await original<typeof import('./booking')>()),
  ownerBooking: mocks.ownerBooking,
  publicSlots: mocks.publicSlots,
  publicBook: mocks.publicBook,
}));

const handlers = await import('./handlers');
const { PRINT_LABELS } = await import('./render');
const { useRuntime } = await import('./runtime');

const PUBLIC = 'https://mail.example.com';
const sessions = { get: vi.fn<(id: string | undefined) => Promise<unknown>>() };
const sent = new Response('ok');
const refusal = new Response(null, { status: 429 });

function install(over: { fetch?: typeof fetch; grants?: unknown } = {}) {
  useRuntime({
    auth: { oidc: {} as never, sessions: sessions as never, key: Buffer.from('k'.repeat(32)), publicUrl: PUBLIC },
    mailTokens: () => Promise.reject(new Error('unused')),
    jmapUrl: 'http://127.0.0.1:12080',
    publicOrigin: PUBLIC,
    accountCenterUrl: 'https://mail.example.com/skrzynki',
    controlPlaneUrl: 'http://127.0.0.1:13002',
    assistantUrl: null,
    bookingGrants: (over.grants ?? null) as never,
    ...(over.fetch ? { fetch: over.fetch } : {}),
  });
}

const request = (path: string, headers: Record<string, string> = {}) => new Request(`${PUBLIC}${path}`, { headers });
const signedIn = { cookie: `${SESSION_COOKIE}=abc` };

beforeEach(() => {
  for (const mock of Object.values(mocks)) if (typeof mock === 'function' && 'mockReset' in mock) mock.mockReset();
  for (const name of ['proxyJmap', 'proxyControlPlane', 'externalAccountCallback', 'renderEmail', 'proxyImage', 'proxyKeyDirectory', 'proxyFeed', 'ownerBooking', 'publicSlots', 'publicBook'] as const)
    mocks[name].mockResolvedValue(sent);
  mocks.limitRequest.mockResolvedValue(null);
  mocks.validImageLink.mockReturnValue(false);
  sessions.get.mockReset().mockResolvedValue({ id: 'session' });
  install();
});

afterEach(() => {
  useRuntime(null);
});

describe('limits of the routes', () => {
  it('answers a spent limit without running the route', async () => {
    mocks.limitRequest.mockResolvedValue(refusal);
    const calls = [
      handlers.register(request('/auth/register')),
      handlers.jmap(request('/bff/jmap/api')),
      handlers.control(request('/api/control/x'), 'x'),
      handlers.keyDirectory(request('/api/key-directory?url=u', signedIn)),
    ];
    for (const result of await Promise.all(calls)) expect(result.status).toBe(429);
    expect(mocks.proxyJmap).not.toHaveBeenCalled();
    expect(mocks.proxyControlPlane).not.toHaveBeenCalled();
    expect(mocks.proxyKeyDirectory).not.toHaveBeenCalled();
  });
});

describe('proxies with the session', () => {
  it('hands the session of the cookie to the JMAP proxy, with the fetch of the runtime only when it has one', async () => {
    await expect(handlers.jmap(request('/bff/jmap/api', signedIn))).resolves.toBe(sent);
    expect(mocks.proxyJmap.mock.calls[0]![1]).toMatchObject({ jmapUrl: 'http://127.0.0.1:12080', publicOrigin: PUBLIC, sessionId: 'abc' });
    expect(mocks.proxyJmap.mock.calls[0]![1]).not.toHaveProperty('fetch');
    const upstream = vi.fn() as unknown as typeof fetch;
    install({ fetch: upstream });
    await handlers.jmap(request('/bff/jmap/api'));
    expect(mocks.proxyJmap.mock.calls[1]![1]).toMatchObject({ fetch: upstream, sessionId: undefined });
  });

  it('hands the control plane its address and the session', async () => {
    const upstream = vi.fn() as unknown as typeof fetch;
    install({ fetch: upstream });
    await expect(handlers.control(request('/api/control/people', signedIn), 'people')).resolves.toBe(sent);
    expect(mocks.proxyControlPlane.mock.calls[0]![1]).toBe('people');
    expect(mocks.proxyControlPlane.mock.calls[0]![2]).toMatchObject({ controlPlaneUrl: 'http://127.0.0.1:13002', sessionId: 'abc', fetch: upstream });
    await handlers.control(request('/api/control/people'), 'people');
    install();
    await handlers.externalCallback(request('/auth/external/callback?code=1', signedIn));
    expect(mocks.externalAccountCallback.mock.calls[0]![1]).not.toHaveProperty('fetch');
    expect(mocks.externalAccountCallback.mock.calls[0]![1]).toMatchObject({ sessionId: 'abc' });
  });
});

describe('the frame of a message', () => {
  const call = async (query: string) => {
    mocks.renderEmail.mockClear();
    await handlers.render(request(`/api/render${query}`, signedIn));
    return mocks.renderEmail.mock.calls[0]!;
  };

  it('passes the account, the message, the remote content choice and the theme', async () => {
    const args = await call('?account=a1&email=e1&remote=1&theme=dark');
    expect(args.slice(0, 4)).toEqual(['a1', 'e1', true, 'dark']);
    expect(args[4]).toMatchObject({ sessionId: 'abc', jmapUrl: 'http://127.0.0.1:12080' });
    expect(args[5]).toBe(false);
  });

  it('uses defaults for what is missing', async () => {
    const args = await call('');
    expect(args.slice(0, 4)).toEqual(['', '', false, 'light']);
  });

  it('prints with the labels of the language', async () => {
    expect((await call('?print=1&lang=en'))[5]).toBe(PRINT_LABELS.en);
    expect((await call('?print=1&lang=de'))[5]).toBe(PRINT_LABELS.pl);
  });

  it('passes the fetch of the runtime on', async () => {
    const upstream = vi.fn() as unknown as typeof fetch;
    install({ fetch: upstream });
    expect((await call('?account=a'))[4]).toMatchObject({ fetch: upstream });
  });
});

describe('images, keys and feeds', () => {
  it('lets a signed link fetch an image without a session', async () => {
    mocks.validImageLink.mockReturnValue(true);
    await expect(handlers.imageProxy(request('/api/image-proxy?url=https%3A%2F%2Fx.pl%2Fa.png'))).resolves.toBe(sent);
    expect(mocks.proxyImage).toHaveBeenCalledWith('https://x.pl/a.png');
    expect(sessions.get).not.toHaveBeenCalled();
  });

  it('lets a signed-in person fetch an image, and refuses everybody else', async () => {
    await handlers.imageProxy(request('/api/image-proxy?url=u', signedIn));
    expect(mocks.proxyImage).toHaveBeenCalledWith('u');
    sessions.get.mockResolvedValue(null);
    const refused = await handlers.imageProxy(request('/api/image-proxy?url=u'));
    expect(refused.status).toBe(401);
    expect(mocks.proxyImage).toHaveBeenCalledTimes(1);
  });

  it('looks a key up only for a signed-in person', async () => {
    await expect(handlers.keyDirectory(request('/api/key-directory?url=https%3A%2F%2Fk.pl', signedIn))).resolves.toBe(sent);
    expect(mocks.proxyKeyDirectory).toHaveBeenCalledWith('https://k.pl');
    sessions.get.mockResolvedValue(null);
    expect((await handlers.keyDirectory(request('/api/key-directory?url=u'))).status).toBe(401);
  });

  it('reads a calendar feed only for a signed-in person', async () => {
    await expect(handlers.calendarFeed(request('/api/calendar-feed?url=https%3A%2F%2Ff.pl', signedIn))).resolves.toBe(sent);
    expect(mocks.proxyFeed).toHaveBeenCalledWith('https://f.pl');
    sessions.get.mockResolvedValue(null);
    expect((await handlers.calendarFeed(request('/api/calendar-feed?url=u'))).status).toBe(401);
  });
});

describe('booking pages', () => {
  it('serves the owner with the store, the session and the grants of the runtime', async () => {
    const grants = { name: 'grants' };
    install({ grants });
    await expect(handlers.bookingOwner(request('/api/booking', signedIn))).resolves.toBe(sent);
    expect(mocks.ownerBooking.mock.calls[0]![1]).toMatchObject({
      store: mocks.store,
      grants,
      sessionId: 'abc',
      visitor: 'unknown',
    });
    expect(mocks.ownerBooking.mock.calls[0]![1]).not.toHaveProperty('fetch');
  });

  it('names the visitor by the first forwarded address and passes the slug and the day', async () => {
    const upstream = vi.fn() as unknown as typeof fetch;
    install({ fetch: upstream });
    const forwarded = { 'x-forwarded-for': ' 203.0.113.9 , 10.0.0.1' };
    await handlers.bookingSlotsOf(request('/api/booking/jan?date=2026-12-01', forwarded), 'jan');
    expect(mocks.publicSlots.mock.calls[0]![0]).toBe('jan');
    expect(mocks.publicSlots.mock.calls[0]![1]).toBe('2026-12-01');
    expect(mocks.publicSlots.mock.calls[0]![2]).toMatchObject({ visitor: '203.0.113.9', grants: null, fetch: upstream });
    const posted = request('/api/booking/jan', forwarded);
    await handlers.bookingBook(posted, 'jan');
    expect(mocks.publicBook.mock.calls[0]![0]).toBe(posted);
    expect(mocks.publicBook.mock.calls[0]![1]).toBe('jan');
  });

  it('passes no day when none is asked for', async () => {
    await handlers.bookingSlotsOf(request('/api/booking/jan'), 'jan');
    expect(mocks.publicSlots.mock.calls[0]![1]).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
