// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/runtime.test.ts
// Responsibility:   Implements runtime.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { beforeEach, describe, expect, it, vi } from 'vitest';

const built = vi.hoisted(() => ({
  oidc: [] as unknown[][],
  session: [] as unknown[][],
  auth: [] as { deps: Record<string, unknown>; accessToken: ReturnType<typeof vi.fn> }[],
  tokens: [] as { args: unknown[]; token: ReturnType<typeof vi.fn>; forget: ReturnType<typeof vi.fn> }[],
  external: [] as unknown[][],
  proxy: [] as Record<string, unknown>[],
  open: vi.fn(),
  offline: vi.fn(),
  shellFetch: vi.fn(),
  openExternal: vi.fn(),
  store: { id: 'secure-store' },
}));

const ENDPOINTS = {
  issuer: 'https://home.example.pl',
  clientId: 'nexus-mail-desktop',
  redirectUri: 'pl.danaco-core.nexus-mail://callback',
  scopes: ['openid'],
  mailTokenUrl: 'https://poczta.example.pl/v1/mail-tokens',
  externalAccountsUrl: 'https://poczta.example.pl/v1/me/external-accounts',
  proxyUrl: 'https://poczta.example.pl/v1/proxy',
  sessionUrl: 'https://poczta.example.pl/jmap/session',
};

vi.mock('@tauri-apps/plugin-http', () => ({ fetch: built.shellFetch }));
vi.mock('./config.js', () => ({ desktopEndpoints: () => ENDPOINTS }));
vi.mock('./secure-store.js', () => ({ shellSecureStore: () => built.store }));
vi.mock('./shell.js', () => ({ tauriShell: { openExternal: built.openExternal } }));
vi.mock('@nexus-mail/client-core', () => ({
  OidcClient: class {
    refresh = vi.fn((token: string) => Promise.resolve(`renewed:${token}`));
    constructor(...args: unknown[]) {
      built.oidc.push(args);
    }
  },
  Session: class {
    constructor(...args: unknown[]) {
      built.session.push(args);
    }
  },
  NativeAuth: class {
    accessToken = vi.fn((force: boolean) => Promise.resolve(`token:${String(force)}`));
    constructor(readonly deps: Record<string, unknown>) {
      built.auth.push(this);
    }
  },
  MailTokens: class {
    token = vi.fn((force: boolean) => Promise.resolve(`mail:${String(force)}`));
    forget = vi.fn();
    constructor(...args: unknown[]) {
      built.tokens.push({ args, token: this.token, forget: this.forget });
    }
  },
  ExternalAccountsApi: class {
    constructor(...args: unknown[]) {
      built.external.push(args);
    }
  },
  ServerProxy: class {
    constructor(options: Record<string, unknown>) {
      built.proxy.push(options);
    }
  },
  MailAccount: { open: built.open, offline: built.offline },
}));

const runtime = await import('./runtime.js');

beforeEach(() => {
  built.open.mockReset();
  built.offline.mockReset();
  built.shellFetch.mockReset();
});

describe('connections of the window', () => {
  it('reads the endpoints from the build environment', () => {
    expect(runtime.endpoints).toBe(ENDPOINTS);
  });

  it('sends HTTP through the shell, which allows only the hosts of the capability', async () => {
    built.shellFetch.mockResolvedValue(new Response('ok'));
    const init = { method: 'POST' };
    await runtime.http('https://poczta.example.pl/x', init);
    expect(built.shellFetch).toHaveBeenCalledWith('https://poczta.example.pl/x', init);
  });

  it('signs in with the client of the desktop at Nexus Home, the key store of the shell and the system browser', () => {
    expect(built.oidc[0]).toEqual([
      {
        issuer: ENDPOINTS.issuer,
        clientId: ENDPOINTS.clientId,
        redirectUri: ENDPOINTS.redirectUri,
        scopes: ENDPOINTS.scopes,
        deviceName: 'Nexus Mail na komputer',
      },
      runtime.http,
    ]);
    expect(built.auth[0]?.deps).toMatchObject({ oidc: runtime.oidc, openBrowser: built.openExternal });
    expect(built.auth[0]?.deps['session']).toBeDefined();
  });

  it('renews tokens through the OIDC client, one window at a time', async () => {
    const [store, renew, clock, exclusively] = built.session[0] as [unknown, (token: string) => Promise<string>, () => number, (work: () => Promise<string>) => Promise<string>];
    expect(store).toBe(built.store);
    expect(clock).toBe(Date.now);
    expect(await renew('refresh-1')).toBe('renewed:refresh-1');
    const request = vi.fn((_name: string, work: () => Promise<string>) => work());
    vi.stubGlobal('navigator', { locks: { request } });
    expect(await exclusively(() => Promise.resolve('renewed'))).toBe('renewed');
    expect(request).toHaveBeenCalledWith('nexus-mail-token-renewal', expect.any(Function));
    vi.unstubAllGlobals();
  });

  it('gives the services the token of the person from the authentication', async () => {
    const [tokenUrl, token, http] = built.tokens[0]!.args as [string, (force: boolean) => Promise<string>, unknown];
    expect(tokenUrl).toBe(ENDPOINTS.mailTokenUrl);
    expect(await token(true)).toBe('token:true');
    expect(http).toBe(runtime.http);
    const [externalUrl, externalToken, externalHttp] = built.external[0] as [string, () => Promise<string>, unknown];
    expect(externalUrl).toBe(ENDPOINTS.externalAccountsUrl);
    expect(await externalToken()).toBe('token:false');
    expect(externalHttp).toBe(runtime.http);
    const options = built.proxy[0]!;
    expect(options['url']).toBe(ENDPOINTS.proxyUrl);
    expect(await (options['token'] as () => Promise<string>)()).toBe('token:false');
    expect(options['fetch']).toBe(runtime.http);
  });
});

describe('accounts', () => {
  it('opens the account with mail tokens of the control plane, and forgets the token at sign-out', async () => {
    built.open.mockResolvedValue({ id: 'account' });
    expect(await runtime.openAccount()).toEqual({ id: 'account' });
    const [sessionUrl, mailToken, http] = built.open.mock.calls[0] as [string, (force: boolean) => Promise<string>, unknown];
    expect(sessionUrl).toBe(ENDPOINTS.sessionUrl);
    expect(await mailToken(false)).toBe('mail:false');
    expect(http).toBe(runtime.http);
    runtime.forgetMailToken();
    expect(built.tokens[0]?.forget).toHaveBeenCalledTimes(1);
  });

  it('opens the account of the last session without the server', () => {
    built.offline.mockReturnValue({ offline: true });
    expect(runtime.openOfflineAccount('acc-1')).toEqual({ offline: true });
    expect(built.offline).toHaveBeenCalledWith(ENDPOINTS.sessionUrl, 'acc-1');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
