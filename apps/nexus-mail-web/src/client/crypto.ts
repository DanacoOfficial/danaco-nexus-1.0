// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/crypto.ts
// Responsibility:   Implements crypto.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  CryptoError,
  CryptoService,
  KeyDirectoryClient,
  KeyRing,
  type KeyVault,
  type OwnKey,
} from '@nexus-mail/client-core';

/**
 * End-to-end encryption in the browser (ADR-0096, ADR-0097). The secret keys are kept in the storage of the browser
 * sealed twice: by the passphrase of the person and by a key of this browser that cannot be read back out of it
 * (a non-extractable `CryptoKey` in IndexedDB), so a copy of the storage alone does not give the keys away.
 */

const DATABASE = 'nexus-mail-device-key';
const STORE = 'keys';
const KEY_NAME = 'key-wrap';

function request<T>(source: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    source.onsuccess = () => {
      resolve(source.result);
    };
    source.onerror = () => {
      reject(source.error ?? new Error('indexeddb'));
    };
  });
}

async function database(factory: IDBFactory): Promise<IDBDatabase> {
  const opening = factory.open(DATABASE, 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore(STORE);
  };
  return request(opening);
}

const toBase64 = (bytes: Uint8Array): string => {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
};

const fromBase64 = (text: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
};

/** The key of this browser: made on first use, kept as a `CryptoKey` that the page cannot export. */
export function browserVault(factory: IDBFactory = indexedDB): KeyVault {
  let cached: Promise<CryptoKey> | null = null;
  const key = (): Promise<CryptoKey> => {
    cached ??= (async () => {
      const db = await database(factory);
      try {
        const stored = await request<CryptoKey | undefined>(db.transaction(STORE).objectStore(STORE).get(KEY_NAME) as IDBRequest<CryptoKey | undefined>);
        if (stored) return stored;
        const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
        // Another tab may have made its key meanwhile: the one stored first wins, in one transaction, so that
        // two tabs never seal with different keys.
        const store = db.transaction(STORE, 'readwrite').objectStore(STORE);
        const first = await request<CryptoKey | undefined>(store.get(KEY_NAME) as IDBRequest<CryptoKey | undefined>);
        if (first) return first;
        await request(store.put(made, KEY_NAME));
        return made;
      } finally {
        db.close();
      }
    })();
    // A storage that failed once (private window, quota) must not keep the vault broken until the page reloads.
    cached.catch(() => {
      cached = null;
    });
    return cached;
  };
  return {
    seal: async (plain) => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(plain));
      return JSON.stringify({ iv: toBase64(iv), data: toBase64(new Uint8Array(data)) });
    },
    open: async (sealed) => {
      try {
        const parsed = JSON.parse(sealed) as { iv: string; data: string };
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: fromBase64(parsed.iv) },
          await key(),
          fromBase64(parsed.data),
        );
        return new TextDecoder().decode(plain);
      } catch {
        throw new CryptoError('damaged');
      }
    },
  };
}

type AskPassphrase = (key: OwnKey) => Promise<string | null>;

let ask: AskPassphrase | null = null;

/** The dialog that asks for a passphrase registers itself here while it is shown. */
export function setPassphraseHandler(handler: AskPassphrase | null): void {
  ask = handler;
}

/**
 * `fetch` for key directories of other domains. The page may not connect to other hosts (`connect-src 'self'`), so the
 * server of the webmail fetches the file for the signed-in person (`/api/key-directory`).
 */
const directoryFetch: typeof fetch = (input) => {
  const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return fetch(`/api/key-directory?url=${encodeURIComponent(address)}`, { credentials: 'same-origin' });
};

const services = new Map<string, CryptoService>();

/** The encryption service of a mailbox of this browser; one for every screen. */
export function cryptoServiceFor(accountId: string): CryptoService {
  let service = services.get(accountId);
  if (!service) {
    service = new CryptoService({
      ring: new KeyRing(localStorage, browserVault(), accountId),
      askPassphrase: (key) => (ask ? ask(key) : Promise.resolve(null)),
      fetch: directoryFetch,
      // The session of the person is held by the server side of the web app (BFF); the browser holds no token.
      directory: new KeyDirectoryClient({
        url: '/api/control/openpgp-keys',
        token: null,
        headers: { 'x-requested-with': 'nexus' },
      }),
    });
    services.set(accountId, service);
  }
  return service;
}

/**
 * The keys belong to the person, not to the mailbox shown: when a delegated mailbox is open, the keys are still those
 * of the person's own mailbox.
 */
export function personalAccountId(ready: { api: { accountId: string }; mailAccounts: readonly { id: string; personal: boolean }[] }): string {
  return ready.mailAccounts.find((account) => account.personal)?.id ?? ready.api.accountId;
}

/** Drops the passphrases held in memory (sign-out): the keys stay in the storage of the browser, sealed. */
export function lockAll(): void {
  for (const service of services.values()) service.lock();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
