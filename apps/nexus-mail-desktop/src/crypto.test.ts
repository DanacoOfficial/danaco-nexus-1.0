// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/crypto.test.ts
// Responsibility:   Implements crypto.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailAccount, OwnKey } from '@nexus-mail/client-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const created = vi.hoisted(() => ({
  services: [] as { deps: Record<string, unknown> }[],
  rings: [] as unknown[][],
  directories: [] as Record<string, unknown>[],
}));
const mocks = vi.hoisted(() => ({
  accessToken: vi.fn(),
  http: vi.fn(),
  secretGet: vi.fn(),
  secretSet: vi.fn(),
  directoryKey: vi.fn(),
}));

vi.mock('@nexus-mail/client-core', async (original) => ({
  ...(await original<typeof import('@nexus-mail/client-core')>()),
  CryptoService: class {
    constructor(readonly deps: Record<string, unknown>) {
      created.services.push(this);
    }
  },
  KeyRing: class {
    constructor(...args: unknown[]) {
      created.rings.push(args);
    }
  },
  KeyDirectoryClient: class {
    constructor(readonly endpoint: Record<string, unknown>) {
      created.directories.push(endpoint);
    }
  },
}));
vi.mock('./runtime.js', () => ({
  auth: { accessToken: mocks.accessToken },
  endpoints: { openpgpKeysUrl: 'https://poczta.example.pl/v1/me/openpgp-keys' },
  http: mocks.http,
}));
vi.mock('./shell.js', () => ({
  tauriShell: { secretGet: mocks.secretGet, secretSet: mocks.secretSet, directoryKey: mocks.directoryKey },
}));

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};
vi.stubGlobal('localStorage', memory());

const { cryptoService, setPassphraseHandler } = await import('./crypto.js');

const account = (id: string) => ({ mail: { accountId: id } }) as unknown as MailAccount;
const depsOf = (id: string) => (cryptoService(account(id)) as unknown as { deps: Record<string, unknown> }).deps;

beforeEach(() => {
  vi.clearAllMocks();
  setPassphraseHandler(null);
});

describe('encryption service of a mailbox', () => {
  it('is made once for every mailbox of the window', () => {
    const first = cryptoService(account('acc-1'));
    expect(cryptoService(account('acc-1'))).toBe(first);
    expect(cryptoService(account('acc-2'))).not.toBe(first);
  });

  it('keeps the keys in the storage of the window, sealed by a key of the system key store', async () => {
    mocks.secretGet.mockResolvedValue(null);
    mocks.secretSet.mockResolvedValue(undefined);
    depsOf('acc-ring');
    const [storage, vault, id] = created.rings.at(-1) as [unknown, { seal: (plain: string) => Promise<string>; open: (sealed: string) => Promise<string> }, string];
    expect(id).toBe('acc-ring');
    expect(storage).toBe(localStorage);
    const sealed = await vault.seal('sekret');
    expect(sealed).not.toContain('sekret');
    expect(mocks.secretGet).toHaveBeenCalledWith('key-wrap');
    expect(mocks.secretSet).toHaveBeenCalledWith('key-wrap', expect.any(String));
    expect(await vault.open(sealed)).toBe('sekret');
  });

  it('publishes keys through the control plane with the token of the person', async () => {
    mocks.accessToken.mockResolvedValue('tok');
    depsOf('acc-dir');
    const endpoint = created.directories.at(-1)!;
    expect(endpoint['url']).toBe('https://poczta.example.pl/v1/me/openpgp-keys');
    expect(await (endpoint['token'] as () => Promise<string>)()).toBe('tok');
    expect(mocks.accessToken).toHaveBeenCalledWith(false);
    expect(endpoint['fetch']).toBe(mocks.http);
  });
});

describe('passphrase', () => {
  it('is asked of the screen that registered itself, and refused when none did', async () => {
    const ask = depsOf('acc-ask')['askPassphrase'] as (key: OwnKey) => Promise<string | null>;
    const key = { id: 'k1' } as OwnKey;
    expect(await ask(key)).toBeNull();
    const handler = vi.fn(() => Promise.resolve('haslo'));
    setPassphraseHandler(handler);
    expect(await ask(key)).toBe('haslo');
    expect(handler).toHaveBeenCalledWith(key);
    setPassphraseHandler(null);
    expect(await ask(key)).toBeNull();
  });
});

describe('key directories of other domains', () => {
  const fetchKey = () => depsOf('acc-fetch')['fetch'] as typeof fetch;

  it('are read by the shell, so that the window needs no access to other hosts', async () => {
    mocks.directoryKey.mockResolvedValueOnce(new Uint8Array([153, 1, 2]));
    const response = await fetchKey()('https://example.org/.well-known/openpgpkey/hu/a');
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([153, 1, 2]));
    expect(mocks.directoryKey).toHaveBeenCalledWith('https://example.org/.well-known/openpgpkey/hu/a');
  });

  it('answer "no key" when the shell has none, whatever form the address came in', async () => {
    mocks.directoryKey.mockResolvedValue(null);
    expect((await fetchKey()(new URL('https://example.org/.well-known/openpgpkey/hu/b'))).status).toBe(404);
    expect(mocks.directoryKey).toHaveBeenLastCalledWith('https://example.org/.well-known/openpgpkey/hu/b');
    expect((await fetchKey()(new Request('https://example.org/.well-known/openpgpkey/hu/c'))).status).toBe(404);
    expect(mocks.directoryKey).toHaveBeenLastCalledWith('https://example.org/.well-known/openpgpkey/hu/c');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
