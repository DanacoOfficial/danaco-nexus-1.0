// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/runtime/crypto.test.ts
// Responsibility:   Implements crypto.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailAccount, OwnKey } from '@nexus-mail/client-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  install: vi.fn(),
  useWebCrypto: vi.fn(),
  accessToken: vi.fn(),
  services: [] as { deps: Record<string, unknown> }[],
  rings: [] as unknown[][],
  directories: [] as Record<string, unknown>[],
  vaults: [] as unknown[],
  fetch: vi.fn(),
}));

vi.mock('react-native-quick-crypto', () => ({ install: mocks.install }));
vi.mock('./auth', () => ({
  auth: { accessToken: mocks.accessToken },
  endpoints: { openpgpKeysUrl: 'https://poczta.example.pl/v1/me/openpgp-keys' },
}));
vi.mock('./kv', () => ({ kv: { kv: true } }));
vi.mock('./secure-values', () => ({ deviceKeySource: { source: 'device' } }));
vi.mock('@nexus-mail/client-core', () => ({
  useWebCrypto: mocks.useWebCrypto,
  deviceVault: (source: unknown) => {
    const vault = { vault: source };
    mocks.vaults.push(vault);
    return vault;
  },
  KeyRing: class {
    constructor(...args: unknown[]) {
      mocks.rings.push(args);
    }
  },
  KeyDirectoryClient: class {
    constructor(readonly endpoint: Record<string, unknown>) {
      mocks.directories.push(endpoint);
    }
  },
  CryptoService: class {
    constructor(readonly deps: Record<string, unknown>) {
      mocks.services.push(this);
    }
  },
}));

const { cryptoService, installWebCrypto, setPassphraseHandler } = await import('./crypto');

const account = (id: string) => ({ mail: { accountId: id } }) as unknown as MailAccount;

beforeEach(() => {
  mocks.fetch.mockReset();
  vi.stubGlobal('fetch', mocks.fetch);
  setPassphraseHandler(null);
});

describe('WebCrypto of the phone', () => {
  it('is installed once and handed to the S/MIME code', () => {
    installWebCrypto();
    installWebCrypto();
    expect(mocks.install).toHaveBeenCalledTimes(1);
    expect(mocks.useWebCrypto).toHaveBeenCalledTimes(1);
    expect(mocks.useWebCrypto).toHaveBeenCalledWith(globalThis.crypto);
  });
});

describe('encryption service of a mailbox', () => {
  it('is made once for every mailbox, keeps its keys in the storage of the app and seals them with the key of the phone', () => {
    const first = cryptoService(account('acc-1'));
    expect(cryptoService(account('acc-1'))).toBe(first);
    expect(cryptoService(account('acc-2'))).not.toBe(first);
    const [storage, vault, id] = mocks.rings[0] as [unknown, unknown, string];
    expect(storage).toEqual({ kv: true });
    expect(vault).toEqual({ vault: { source: 'device' } });
    expect(id).toBe('acc-1');
  });

  it('publishes keys through the control plane with the token of the person and looks directories up over HTTP', async () => {
    mocks.accessToken.mockResolvedValue('tok');
    mocks.fetch.mockResolvedValue(new Response('ok'));
    const service = cryptoService(account('acc-http'));
    const endpoint = mocks.directories.at(-1)!;
    expect(endpoint['url']).toBe('https://poczta.example.pl/v1/me/openpgp-keys');
    expect(await (endpoint['token'] as () => Promise<string>)()).toBe('tok');
    expect(mocks.accessToken).toHaveBeenCalledWith(false);
    await (endpoint['fetch'] as typeof fetch)('https://poczta.example.pl/x', { method: 'PUT' });
    expect(mocks.fetch).toHaveBeenLastCalledWith('https://poczta.example.pl/x', { method: 'PUT' });
    await (service as unknown as { deps: { fetch: typeof fetch } }).deps.fetch('https://example.org/key');
    expect(mocks.fetch).toHaveBeenLastCalledWith('https://example.org/key', undefined);
  });

  it('asks the prompt that registered itself for a passphrase, and gets none without one', async () => {
    const ask = (cryptoService(account('acc-ask')) as unknown as { deps: { askPassphrase: (key: OwnKey) => Promise<string | null> } }).deps.askPassphrase;
    const key = { id: 'k1' } as OwnKey;
    expect(await ask(key)).toBeNull();
    const handler = vi.fn(() => Promise.resolve('haslo'));
    setPassphraseHandler(handler);
    expect(await ask(key)).toBe('haslo');
    expect(handler).toHaveBeenCalledWith(key);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
