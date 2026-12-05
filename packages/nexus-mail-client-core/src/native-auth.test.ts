// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/native-auth.test.ts
// Responsibility:   Implements native-auth.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { OidcError } from './oidc.js';
import { Session, type Tokens } from './session.js';
import { describe, expect, it, vi } from 'vitest';
import { type AuthState, NativeAuth, signInThroughBrowser } from './native-auth.js';

function memoryStore() {
  const values = new Map<string, string>();
  return {
    values,
    getItemAsync: (key: string) => Promise.resolve(values.get(key) ?? null),
    setItemAsync: (key: string, value: string) => {
      values.set(key, value);
      return Promise.resolve();
    },
    deleteItemAsync: (key: string) => {
      values.delete(key);
      return Promise.resolve();
    },
  };
}

function setup(overrides: { complete?: () => Promise<Tokens> } = {}) {
  const store = memoryStore();
  const oidc = {
    start: vi.fn(() =>
      Promise.resolve({
        url: 'https://home.example/authorize?x=1',
        pending: { state: 's', codeVerifier: 'v' },
      }),
    ),
    complete: vi.fn(
      overrides.complete ??
        (() => Promise.resolve({ accessToken: 'a1', refreshToken: 'r1', expiresAt: Date.now() + 600_000 })),
    ),
    refresh: vi.fn((_token: string) =>
      Promise.resolve({ accessToken: 'a2', expiresAt: Date.now() + 600_000 }),
    ),
    revoke: vi.fn(() => Promise.resolve()),
  };
  const openBrowser = vi.fn((_url: string) => Promise.resolve());
  const auth = new NativeAuth({
    oidc,
    session: new Session(store, (token) => oidc.refresh(token)),
    openBrowser,
  });
  const states: AuthState[] = [];
  auth.subscribe((state) => states.push(state));
  return { auth, oidc, openBrowser, store, states };
}

describe('NativeAuth registration', () => {
  it('opens the registration page of Home that continues to the same sign-in, and finishes it like a sign-in', async () => {
    const { auth, openBrowser, oidc, states } = setup();
    await auth.begin({ register: true });
    const opened = new URL(String(openBrowser.mock.calls[0]?.[0]));
    expect(opened.origin + opened.pathname).toBe('https://home.example/create-account');
    expect(opened.searchParams.get('next')).toBe('/authorize?x=1');
    await auth.handleCallback('pl.danaco-core.nexus-mail://callback?code=c&state=s');
    expect(oidc.complete).toHaveBeenCalledOnce();
    expect(states.at(-1)).toBe('signed-in');
  });

  it('opens the plain sign-in address without the option', async () => {
    const { auth, openBrowser } = setup();
    await auth.begin();
    expect(openBrowser).toHaveBeenCalledWith('https://home.example/authorize?x=1');
  });
});

describe('NativeAuth', () => {
  it('starts signed out when the key store is empty', async () => {
    const { auth, states } = setup();
    expect(auth.state).toBe('unknown');
    expect(await auth.restore()).toBe('signed-out');
    expect(states).toEqual(['signed-out']);
  });

  it('signs in through the browser and the return address', async () => {
    const { auth, oidc, openBrowser, store, states } = setup();
    await auth.begin();
    expect(openBrowser).toHaveBeenCalledWith('https://home.example/authorize?x=1');
    await auth.handleCallback('pl.danaco-core.nexus-mail://callback?code=c&state=s');
    expect(oidc.complete).toHaveBeenCalledWith(
      { state: 's', codeVerifier: 'v' },
      'pl.danaco-core.nexus-mail://callback?code=c&state=s',
    );
    expect(states).toEqual(['waiting', 'signed-in']);
    expect(store.values.size).toBe(1);
    expect(await auth.accessToken()).toBe('a1');
  });

  it('restores a session saved earlier', async () => {
    const { auth, store } = setup();
    store.values.set(
      'nexus-mail.tokens',
      JSON.stringify({ accessToken: 'saved', expiresAt: Date.now() + 600_000 }),
    );
    expect(await auth.restore()).toBe('signed-in');
  });

  it('ignores a return address when no sign-in waits', async () => {
    const { auth, oidc } = setup();
    await auth.handleCallback('pl.danaco-core.nexus-mail://callback?code=c&state=s');
    expect(oidc.complete).not.toHaveBeenCalled();
  });

  it('goes back to signed out and reports a failed exchange', async () => {
    const { auth, states } = setup({ complete: () => Promise.reject(new OidcError('state', 'bad')) });
    await auth.begin();
    await expect(auth.handleCallback('x://cb?code=c&state=zly')).rejects.toBeInstanceOf(OidcError);
    expect(states.at(-1)).toBe('signed-out');
    await auth.handleCallback('x://cb?code=c&state=s');
    expect(states).toEqual(['waiting', 'signed-out']);
  });

  it('lets the person cancel a waiting sign-in', async () => {
    const { auth, states } = setup();
    await auth.begin();
    auth.cancel();
    auth.cancel();
    expect(states).toEqual(['waiting', 'signed-out']);
  });

  it('signs out at the provider and in the key store', async () => {
    const { auth, oidc, store, states } = setup();
    await auth.begin();
    await auth.handleCallback('x://cb?code=c&state=s');
    await auth.signOut();
    expect(oidc.revoke).toHaveBeenCalledWith('r1');
    expect(store.values.size).toBe(0);
    expect(states.at(-1)).toBe('signed-out');
  });

  it('expires the session only while signed in', async () => {
    const { auth, states } = setup();
    auth.expire();
    expect(states).toEqual([]);
    await auth.begin();
    await auth.handleCallback('x://cb?code=c&state=s');
    auth.expire();
    expect(states.at(-1)).toBe('signed-out');
  });

  it('stops notifying a listener that unsubscribed', async () => {
    const { auth, states } = setup();
    const quiet: AuthState[] = [];
    auth.subscribe((state) => quiet.push(state))();
    await auth.restore();
    expect(quiet).toEqual([]);
    expect(states).toEqual(['signed-out']);
  });
});

describe('signInThroughBrowser', () => {
  it('finishes the sign-in with the address the browser session returns', async () => {
    const { auth, states } = setup();
    await signInThroughBrowser(auth, () =>
      Promise.resolve({ type: 'success', url: 'x://cb?code=c&state=s' }),
    );
    expect(states).toEqual(['waiting', 'signed-in']);
  });

  it('goes back to the sign-in screen when the person dismisses the browser', async () => {
    const { auth, states } = setup();
    await signInThroughBrowser(auth, () => Promise.resolve({ type: 'dismiss' }));
    expect(states).toEqual(['waiting', 'signed-out']);
  });
});

describe('NativeAuth without a browser opener', () => {
  it('cannot begin a sign-in on its own', async () => {
    const auth = new NativeAuth({
      oidc: {
        start: () => Promise.reject(new Error('unused')),
        complete: () => Promise.reject(new Error('unused')),
        refresh: () => Promise.reject(new Error('unused')),
        revoke: () => Promise.resolve(),
      },
      session: new Session(memoryStore(), () => Promise.reject(new Error('unused'))),
    });
    await expect(auth.begin()).rejects.toThrow('opens the browser itself');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
