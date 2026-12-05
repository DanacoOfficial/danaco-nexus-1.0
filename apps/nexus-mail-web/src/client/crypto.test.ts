// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/crypto.test.ts
// Responsibility:   Implements crypto.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { CryptoError } from '@nexus-mail/client-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserVault, cryptoServiceFor, lockAll, personalAccountId, setPassphraseHandler } from './crypto';

/** The part of IndexedDB the vault uses: one database with one store of keys that survives between opens. */
function fakeIndexedDb(options: { failOpen?: () => boolean; onSecondGet?: (store: Map<string, unknown>) => void } = {}) {
  const store = new Map<string, unknown>();
  let gets = 0;
  const request = <T>(run: () => T, failing = false) => {
    const handle: { result?: T; error?: Error; onsuccess?: () => void; onerror?: () => void } = {};
    queueMicrotask(() => {
      if (failing) {
        handle.error = new Error('storage refused');
        handle.onerror?.();
        return;
      }
      handle.result = run();
      handle.onsuccess?.();
    });
    return handle;
  };
  const objectStore = () => ({
    get: (key: string) =>
      request(() => {
        gets += 1;
        if (gets === 2) options.onSecondGet?.(store);
        return store.get(key);
      }),
    put: (value: unknown, key: string) =>
      request(() => {
        store.set(key, value);
        return key;
      }),
  });
  const database = { transaction: () => ({ objectStore }), close: vi.fn(), createObjectStore: vi.fn() };
  const factory = {
    open: vi.fn(() => {
      const failing = options.failOpen?.() ?? false;
      const handle: { result: typeof database; error?: Error; onupgradeneeded?: () => void; onsuccess?: () => void; onerror?: () => void } = {
        result: database,
      };
      queueMicrotask(() => {
        handle.onupgradeneeded?.();
        if (failing) {
          handle.error = new Error('storage refused');
          handle.onerror?.();
        } else handle.onsuccess?.();
      });
      return handle;
    }),
  };
  return { factory: factory as unknown as IDBFactory, store, database, open: factory.open };
}

afterEach(() => {
  setPassphraseHandler(null);
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('key of the browser', () => {
  it('seals a text and opens it again, keeping one key that the page cannot export', async () => {
    const db = fakeIndexedDb();
    const vault = browserVault(db.factory);
    const sealed = await vault.seal('sekret ąę');
    expect(sealed).not.toContain('sekret');
    expect(JSON.parse(sealed)).toEqual({ iv: expect.any(String), data: expect.any(String) });
    expect(await vault.open(sealed)).toBe('sekret ąę');
    expect(db.store.size).toBe(1);
    expect(((db.store.get('key-wrap') as CryptoKey).extractable)).toBe(false);
    expect(db.open).toHaveBeenCalledTimes(1);
    expect(db.database.close).toHaveBeenCalledTimes(1);
  });

  it('reads the key stored by an earlier session', async () => {
    const db = fakeIndexedDb();
    const sealed = await browserVault(db.factory).seal('x');
    expect(await browserVault(db.factory).open(sealed)).toBe('x');
    expect(db.store.size).toBe(1);
  });

  it('keeps the key another tab stored first', async () => {
    const other = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const db = fakeIndexedDb({
      onSecondGet: (store) => {
        store.set('key-wrap', other);
      },
    });
    const sealed = await browserVault(db.factory).seal('x');
    expect(db.store.get('key-wrap')).toBe(other);
    const iv = Uint8Array.from(atob((JSON.parse(sealed) as { iv: string }).iv), (char) => char.charCodeAt(0));
    const data = Uint8Array.from(atob((JSON.parse(sealed) as { data: string }).data), (char) => char.charCodeAt(0));
    expect(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, other, data))).toBe('x');
  });

  it('works again after the storage failed once', async () => {
    let failing = true;
    const db = fakeIndexedDb({ failOpen: () => failing });
    const vault = browserVault(db.factory);
    await expect(vault.seal('x')).rejects.toThrow('storage refused');
    failing = false;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await vault.open(await vault.seal('x'))).toBe('x');
  });

  it('calls a text that is not sealed with its key damaged', async () => {
    const vault = browserVault(fakeIndexedDb().factory);
    await expect(vault.open('not json')).rejects.toBeInstanceOf(CryptoError);
    await expect(vault.open('not json')).rejects.toMatchObject({ reason: 'damaged' });
    const sealed = await browserVault(fakeIndexedDb().factory).seal('x');
    await expect(vault.open(sealed)).rejects.toMatchObject({ reason: 'damaged' });
  });
});

describe('encryption service of a mailbox', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', fakeIndexedDb().factory);
  });

  it('is one for every mailbox of the browser', () => {
    expect(cryptoServiceFor('acc-1')).toBe(cryptoServiceFor('acc-1'));
    expect(cryptoServiceFor('acc-1')).not.toBe(cryptoServiceFor('acc-2'));
  });

  it('asks the dialog that registered itself for a passphrase, and gets none without one', async () => {
    const service = cryptoServiceFor('acc-ask');
    const key = { id: 'k1' } as never;
    const ask = (service as unknown as { deps: { askPassphrase: (key: never) => Promise<string | null> } }).deps.askPassphrase;
    expect(await ask(key)).toBeNull();
    const handler = vi.fn(() => Promise.resolve('haslo'));
    setPassphraseHandler(handler);
    expect(await ask(key)).toBe('haslo');
    expect(handler).toHaveBeenCalledWith(key);
  });

  it('looks key directories up through the server of the webmail, which fetches them for the person', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('', { status: 404 })));
    vi.stubGlobal('fetch', fetchMock);
    const found = await cryptoServiceFor('acc-wkd').recipientKeys(['anna@example.org'], 'openpgp');
    expect(found).toEqual([{ email: 'anna@example.org', key: null, source: null, verified: false }]);
    expect(fetchMock).toHaveBeenCalled();
    const [address, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(address.startsWith('/api/key-directory?url=https%3A%2F%2F')).toBe(true);
    expect(init).toEqual({ credentials: 'same-origin' });
  });

  it('forgets the passphrases of every service when the person signs out', () => {
    const first = cryptoServiceFor('acc-lock-1');
    const second = cryptoServiceFor('acc-lock-2');
    const locks = [vi.spyOn(first, 'lock'), vi.spyOn(second, 'lock')];
    lockAll();
    for (const lock of locks) expect(lock).toHaveBeenCalledTimes(1);
  });
});

describe('keys of the person', () => {
  it('belong to the personal mailbox, also while a shared one is shown', () => {
    const ready = (accounts: { id: string; personal: boolean }[]) => ({ api: { accountId: 'shown' }, mailAccounts: accounts });
    expect(personalAccountId(ready([{ id: 'shared', personal: false }, { id: 'own', personal: true }]))).toBe('own');
    expect(personalAccountId(ready([{ id: 'shared', personal: false }]))).toBe('shown');
    expect(personalAccountId(ready([]))).toBe('shown');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
