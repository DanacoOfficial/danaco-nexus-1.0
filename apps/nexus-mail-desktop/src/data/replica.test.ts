// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/data/replica.test.ts
// Responsibility:   Implements replica.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailAccount } from '@nexus-mail/client-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  secretGet: vi.fn(),
  secretSet: vi.fn(),
  secretDelete: vi.fn(),
  deviceVault: vi.fn(),
  vaults: [] as { seal: ReturnType<typeof vi.fn>; open: ReturnType<typeof vi.fn> }[],
  loaders: [] as { load: () => Promise<string | null>; save: (value: string) => Promise<void> }[],
  createCollaboration: vi.fn(),
  offlineCollaboration: vi.fn(),
  engineBodies: vi.fn(() => 'bodies'),
  stores: [] as { inner: unknown; sealer: unknown; sealExisting: ReturnType<typeof vi.fn> }[],
  engines: [] as unknown[][],
  repositories: [] as { args: unknown[]; online: boolean }[],

  outboxes: [] as unknown[][],
  openDatabase: vi.fn(),
}));

vi.mock('../shell.js', () => ({
  tauriShell: { secretGet: mocks.secretGet, secretSet: mocks.secretSet, secretDelete: mocks.secretDelete },
}));
vi.mock('@nexus-mail/client-core', () => ({
  createCollaboration: mocks.createCollaboration,
  offlineCollaboration: mocks.offlineCollaboration,
  engineBodies: mocks.engineBodies,
  deviceVault: (loader: (typeof mocks.loaders)[number]) => {
    mocks.loaders.push(loader);
    const vault = { seal: vi.fn((plain: string) => Promise.resolve(`sealed:${plain}`)), open: vi.fn((sealed: string) => Promise.resolve(sealed)) };
    mocks.vaults.push(vault);
    return vault;
  },
  MailRepository: class {
    online = true;
    readonly args: unknown[];
    constructor(...args: unknown[]) {
      this.args = args;
      mocks.repositories.push(this);
    }
  },
  MessageOutbox: class {
    constructor(...args: unknown[]) {
      mocks.outboxes.push(args);
    }
  },
}));
vi.mock('@nexus-mail/sync', () => ({
  EncryptedStore: class {
    sealExisting = vi.fn(() => Promise.resolve());
    close = vi.fn();
    constructor(readonly inner: unknown, readonly sealer: unknown) {
      mocks.stores.push(this);
    }
  },
  IndexedDbStore: { open: mocks.openDatabase, databaseName: (id: string) => `nexus-mail:${id}` },
  SyncEngine: class {
    constructor(...args: unknown[]) {
      mocks.engines.push(args);
    }
  },
}));

const replica = await import('./replica.js');

const memory = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

const account = (over: Record<string, unknown> = {}) =>
  ({
    mail: { accountId: 'acc-1' },
    client: { id: 'client' },
    offline: false,
    calendar: vi.fn(() => Promise.resolve('calendar')),
    contacts: vi.fn(() => Promise.resolve('contacts')),
    notes: vi.fn(() => Promise.resolve('notes')),
    ...over,
  }) as unknown as MailAccount;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('indexedDB', { name: 'the databases of the window' });
  mocks.stores.length = 0;
  mocks.engines.length = 0;
  mocks.repositories.length = 0;
  mocks.outboxes.length = 0;
  mocks.openDatabase.mockResolvedValue({ database: 'indexeddb' });
  mocks.createCollaboration.mockResolvedValue('collaboration');
  mocks.offlineCollaboration.mockReturnValue('offline-collaboration');
});

describe('copy of a mailbox', () => {
  it('opens the sealed copy, seals one made before sealing once and remembers it', async () => {
    const storage = memory();
    const opened = await replica.openReplica(account(), storage);
    expect(opened.accountId).toBe('acc-1');
    expect(mocks.openDatabase).toHaveBeenCalledWith(indexedDB, 'acc-1');
    expect(mocks.stores[0]?.sealExisting).toHaveBeenCalledTimes(1);
    expect(storage.data.get('nexus-mail.sealed.acc-1')).toBe('1');
    await replica.openReplica(account(), storage);
    expect(mocks.stores[1]?.sealExisting).not.toHaveBeenCalled();
  });

  it('builds the engine, the repository and the outbox on the sealed store', async () => {
    const opened = await replica.openReplica(account(), memory());
    expect(opened.collaboration).toBe('collaboration');
    expect(mocks.engines[0]).toEqual([{ accountId: 'acc-1' }, opened.store]);
    expect(mocks.engineBodies).toHaveBeenCalledWith(opened.engine, opened.store);
    expect(mocks.repositories[0]?.args).toEqual([{ accountId: 'acc-1' }, opened.engine, opened.store, 'bodies']);
    expect(mocks.outboxes[0]).toEqual([opened.store]);
  });

  it('reads calendar, contacts and notes of an account that is online, and works without calendar or contacts', async () => {
    const feeds = vi.fn();
    await replica.openReplica(account(), memory(), { readFeed: feeds });
    expect(mocks.createCollaboration).toHaveBeenCalledWith(
      { id: 'client' },
      mocks.stores[0],
      { calendar: 'calendar', contacts: 'contacts', notes: 'notes' },
      expect.objectContaining({ readFeed: feeds }),
    );
    await replica.openReplica(
      account({ calendar: vi.fn(() => Promise.reject(new Error('none'))), contacts: vi.fn(() => Promise.reject(new Error('none'))) }),
      memory(),
    );
    expect(mocks.createCollaboration).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      { calendar: null, contacts: null, notes: 'notes' },
      expect.anything(),
    );
  });

  it('has no calendar reader unless it is given one', async () => {
    await replica.openReplica(account(), memory());
    const feeds = mocks.createCollaboration.mock.calls[0]![3] as { readFeed: (url: string) => Promise<string> };
    await expect(feeds.readFeed('https://example.org/a.ics')).rejects.toThrow('no reader of calendars from the web');
  });

  it('leaves calendar, contacts and notes out of a delegated mailbox, and uses the copy only when offline', async () => {
    expect((await replica.openReplica(account(), memory(), { mailOnly: true })).collaboration).toBeNull();
    expect(mocks.createCollaboration).not.toHaveBeenCalled();
    const offline = await replica.openReplica(account({ offline: true }), memory());
    expect(offline.collaboration).toBe('offline-collaboration');
    expect(mocks.offlineCollaboration).toHaveBeenCalledWith(mocks.stores.at(-1), expect.objectContaining({ storage: expect.anything() }));
    expect(mocks.createCollaboration).not.toHaveBeenCalled();
  });

  it('marks the repository offline for an account without the server', async () => {
    const opened = await replica.openReplica(account({ offline: true }), memory());
    expect((opened.repository as unknown as { online: boolean }).online).toBe(false);
    const online = await replica.openReplica(account(), memory());
    expect((online.repository as unknown as { online: boolean }).online).toBe(true);
  });
});

describe('key of the copy', () => {
  it('is made in the key store of the system on first use and used to seal what the copy keeps', async () => {
    await replica.openReplica(account(), memory());
    const sealer = mocks.stores[0]!.sealer as { seal: (plain: string) => Promise<string>; open: (sealed: string) => Promise<string> };
    expect(await sealer.seal('x')).toBe('sealed:x');
    expect(await sealer.open('y')).toBe('y');
    const loader = mocks.loaders[0]!;
    mocks.secretGet.mockResolvedValue('stored');
    mocks.secretSet.mockResolvedValue(undefined);
    expect(await loader.load()).toBe('stored');
    await loader.save('new');
    expect(mocks.secretGet).toHaveBeenCalledWith('local-key');
    expect(mocks.secretSet).toHaveBeenCalledWith('local-key', 'new');
  });

  it('is deleted at sign-out, even when the key store refuses, and a new one is made afterwards', async () => {
    const before = mocks.vaults.length;
    mocks.secretDelete.mockRejectedValueOnce(new Error('locked'));
    await replica.forgetLocalKey();
    expect(mocks.secretDelete).toHaveBeenCalledWith('local-key');
    expect(mocks.vaults.length).toBe(before + 1);
    await replica.openReplica(account(), memory());
    const sealer = mocks.stores[0]!.sealer as { seal: (plain: string) => Promise<string> };
    await sealer.seal('after');
    expect(mocks.vaults.at(-1)?.seal).toHaveBeenCalledWith('after');
  });
});

describe('last account', () => {
  it('is remembered, read and forgotten', () => {
    const storage = { ...memory(), removeItem: vi.fn() };
    expect(replica.rememberedAccount(storage)).toBeNull();
    replica.rememberAccount(storage, 'acc-1');
    expect(replica.rememberedAccount(storage)).toBe('acc-1');
    replica.forgetRememberedAccount(storage);
    expect(storage.removeItem).toHaveBeenCalledWith('nexus-mail.account');
  });

  it('survives a storage that refuses', () => {
    const refusing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(() => {
      replica.rememberAccount(refusing, 'acc-1');
    }).not.toThrow();
    expect(replica.rememberedAccount(refusing)).toBeNull();
    expect(() => {
      replica.forgetRememberedAccount(refusing);
    }).not.toThrow();
  });
});

describe('deleting the copy', () => {
  function database(outcome: 'onsuccess' | 'onerror' | 'onblocked') {
    return (name: string) => {
      const request: Record<string, (() => void) | undefined> = {};
      deleted.push(name);
      queueMicrotask(() => {
        request[outcome]?.();
      });
      return request;
    };
  }
  const deleted: string[] = [];

  beforeEach(() => {
    deleted.length = 0;
  });

  it('deletes the database of the mailbox and those of the delegated mailboxes that were opened', async () => {
    vi.stubGlobal('indexedDB', {
      databases: () => Promise.resolve([{ name: 'nexus-mail:acc-2' }, { name: 'other' }, {}, { name: 'nexus-mail:acc-1' }]),
      deleteDatabase: database('onsuccess'),
    });
    await replica.deleteReplica('acc-1');
    expect(deleted.sort()).toEqual(['nexus-mail:acc-1', 'nexus-mail:acc-2']);
  });

  it('does not wait for a database that cannot be deleted, or for a list that cannot be read', async () => {
    for (const outcome of ['onerror', 'onblocked'] as const) {
      deleted.length = 0;
      vi.stubGlobal('indexedDB', { databases: () => Promise.reject(new Error('unsupported')), deleteDatabase: database(outcome) });
      await replica.deleteReplica('acc-1');
      expect(deleted).toEqual(['nexus-mail:acc-1']);
    }
    vi.unstubAllGlobals();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
