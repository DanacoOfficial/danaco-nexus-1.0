// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/auth.test.ts
// Responsibility:   Implements auth.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  platform: { OS: 'android' as 'android' | 'ios' },
  maybeCompleteAuthSession: vi.fn(),
  openAuthSessionAsync: vi.fn(),
  signInThroughBrowser: vi.fn(),
  mobileEndpoints: vi.fn(),
  oidc: [] as unknown[][],
  session: [] as unknown[][],
  auth: [] as { deps: Record<string, unknown>; signOut: ReturnType<typeof vi.fn>; accessToken: ReturnType<typeof vi.fn> }[],
  tokens: [] as { args: unknown[]; forget: ReturnType<typeof vi.fn> }[],
  external: [] as unknown[][],
  proxy: [] as Record<string, unknown>[],
  fetch: vi.fn(),
}));

const ENDPOINTS = {
  issuer: 'https://home.example.pl',
  clientId: 'nexus-mail-mobile',
  redirectUri: 'pl.danaco-core.nexus-mail://callback',
  scopes: ['openid'],
  mailTokenUrl: 'https://poczta.example.pl/v1/mail-tokens',
  externalAccountsUrl: 'https://poczta.example.pl/v1/me/external-accounts',
  proxyUrl: 'https://poczta.example.pl/v1/proxy',
};

vi.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: mocks.maybeCompleteAuthSession,
  openAuthSessionAsync: mocks.openAuthSessionAsync,
}));
vi.mock('react-native', () => ({ Platform: mocks.platform }));
vi.mock('../config', () => ({
  mobileEndpoints: (environment: unknown) => {
    mocks.mobileEndpoints(environment);
    return ENDPOINTS;
  },
}));
vi.mock('./expo-crypto-source', () => ({ expoCryptoSource: { source: 'expo' } }));
vi.mock('./secure-values', () => ({ chunkedSecureStore: () => ({ store: 'chunked' }) }));
vi.mock('@nexus-mail/client-core', () => ({
  signInThroughBrowser: mocks.signInThroughBrowser,
  OidcClient: class {
    refresh = vi.fn((token: string) => Promise.resolve(`renewed:${token}`));
    constructor(...args: unknown[]) {
      mocks.oidc.push(args);
    }
  },
  Session: class {
    constructor(...args: unknown[]) {
      mocks.session.push(args);
    }
  },
  NativeAuth: class {
    signOut = vi.fn(() => Promise.resolve());
    accessToken = vi.fn((force?: boolean) => Promise.resolve(`token:${String(force)}`));
    constructor(readonly deps: Record<string, unknown>) {
      mocks.auth.push(this);
    }
  },
  MailTokens: class {
    forget = vi.fn();
    constructor(...args: unknown[]) {
      mocks.tokens.push({ args, forget: this.forget });
    }
  },
  ExternalAccountsApi: class {
    constructor(...args: unknown[]) {
      mocks.external.push(args);
    }
  },
  ServerProxy: class {
    constructor(options: Record<string, unknown>) {
      mocks.proxy.push(options);
    }
  },
}));

async function load(os: 'android' | 'ios') {
  vi.resetModules();
  for (const list of [mocks.oidc, mocks.session, mocks.auth, mocks.tokens, mocks.external, mocks.proxy]) list.length = 0;
  mocks.platform.OS = os;
  return import('./auth');
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', mocks.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('connections of the app', () => {
  it('finishes a sign-in session left open by the browser and reads the endpoints from literal build variables', async () => {
    vi.stubEnv('EXPO_PUBLIC_NEXUS_URL', 'https://nexus.example.pl');
    vi.stubEnv('EXPO_PUBLIC_NEXUS_ISSUER', 'https://home.example.pl');
    const auth = await load('android');
    expect(mocks.maybeCompleteAuthSession).toHaveBeenCalledTimes(1);
    expect(auth.endpoints).toBe(ENDPOINTS);
    expect(mocks.mobileEndpoints).toHaveBeenCalledWith({
      EXPO_PUBLIC_NEXUS_URL: 'https://nexus.example.pl',
      EXPO_PUBLIC_NEXUS_ISSUER: 'https://home.example.pl',
      EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL: undefined,
      EXPO_PUBLIC_NEXUS_ASSISTANT_URL: undefined,
    });
    vi.unstubAllEnvs();
  });

  it('names the device by the platform and gives the OIDC client the HTTP and the randomness of the phone', async () => {
    await load('ios');
    const [config, http, source] = mocks.oidc[0] as [Record<string, unknown>, typeof fetch, unknown];
    expect(config).toMatchObject({ issuer: ENDPOINTS.issuer, clientId: ENDPOINTS.clientId, deviceName: 'Nexus Mail na iPhone' });
    expect(source).toEqual({ source: 'expo' });
    mocks.fetch.mockResolvedValue(new Response('ok'));
    await http('https://home.example.pl/x', { method: 'POST' });
    expect(mocks.fetch).toHaveBeenCalledWith('https://home.example.pl/x', { method: 'POST' });
    await load('android');
    expect((mocks.oidc[0]![0] as Record<string, unknown>)['deviceName']).toBe('Nexus Mail na Androida');
  });

  it('renews the tokens through the OIDC client and keeps them in pieces in the key store', async () => {
    await load('android');
    const [store, renew] = mocks.session[0] as [unknown, (token: string) => Promise<string>];
    expect(store).toEqual({ store: 'chunked' });
    expect(await renew('refresh-1')).toBe('renewed:refresh-1');
  });

  it('gives the services of the control plane the token of the person', async () => {
    const auth = await load('android');
    expect(auth.auth).toBe(mocks.auth[0]);
    const [url, token] = mocks.tokens[0]!.args as [string, (force: boolean) => Promise<string>];
    expect(url).toBe(ENDPOINTS.mailTokenUrl);
    expect(await token(true)).toBe('token:true');
    const [externalUrl, externalToken, externalFetch] = mocks.external[0] as [string, () => Promise<string>, typeof fetch];
    expect(externalUrl).toBe(ENDPOINTS.externalAccountsUrl);
    expect(await externalToken()).toBe('token:false');
    mocks.fetch.mockResolvedValue(new Response('ok'));
    await externalFetch('https://poczta.example.pl/a');
    expect(mocks.fetch).toHaveBeenCalledWith('https://poczta.example.pl/a', undefined);
    const proxy = mocks.proxy[0]!;
    expect(proxy['url']).toBe(ENDPOINTS.proxyUrl);
    expect(await (proxy['token'] as () => Promise<string>)()).toBe('token:false');
    await (proxy['fetch'] as typeof fetch)('https://poczta.example.pl/b', { method: 'GET' });
    expect(mocks.fetch).toHaveBeenLastCalledWith('https://poczta.example.pl/b', { method: 'GET' });
  });
});

describe('signing in and out', () => {
  it('opens the sign-in address in the browser of the system and returns the address it came back with', async () => {
    const { signIn, auth } = await load('android');
    mocks.signInThroughBrowser.mockImplementation(async (_auth: unknown, open: (url: string) => Promise<unknown>) => {
      expect(await open('https://home.example.pl/authorize')).toEqual({ type: 'success', url: 'pl.danaco-core.nexus-mail://callback?code=1' });
      expect(await open('https://home.example.pl/authorize')).toEqual({ type: 'cancel' });
    });
    mocks.openAuthSessionAsync
      .mockResolvedValueOnce({ type: 'success', url: 'pl.danaco-core.nexus-mail://callback?code=1' })
      .mockResolvedValueOnce({ type: 'dismiss' });
    await signIn();
    expect(mocks.signInThroughBrowser).toHaveBeenCalledWith(auth, expect.any(Function), {});
    expect(mocks.openAuthSessionAsync).toHaveBeenCalledWith('https://home.example.pl/authorize', ENDPOINTS.redirectUri);
  });

  it('can start with the registration of Nexus Home', async () => {
    const { signIn } = await load('android');
    mocks.signInThroughBrowser.mockResolvedValue(undefined);
    await signIn({ register: true });
    expect(mocks.signInThroughBrowser).toHaveBeenCalledWith(expect.anything(), expect.any(Function), { register: true });
  });

  it('forgets the mail token and ends the session at sign-out', async () => {
    const { signOut } = await load('android');
    await signOut();
    expect(mocks.tokens[0]?.forget).toHaveBeenCalledTimes(1);
    expect(mocks.auth[0]?.signOut).toHaveBeenCalledTimes(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
