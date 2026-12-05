// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/data/replica.ts
// Responsibility:   Implements replica.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  type Collaboration,
  createCollaboration,
  deviceVault,
  engineBodies,
  type MailAccount,
  MailRepository,
  MessageOutbox,
  offlineCollaboration,
} from '@nexus-mail/client-core';
import { EncryptedStore, IndexedDbStore, SyncEngine } from '@nexus-mail/sync';
import { tauriShell } from '../shell.js';

/**
 * The key that seals the copy of the mailbox at rest lives in the key store of the system (ADR-0099); it is made on
 * first use and deleted at sign-out together with the copy.
 */
const LOCAL_KEY = 'local-key';
const makeSealer = () =>
  deviceVault({
    load: () => tauriShell.secretGet(LOCAL_KEY),
    save: (value) => tauriShell.secretSet(LOCAL_KEY, value),
  });
let current = makeSealer();
const localSealer = {
  seal: (plain: string) => current.seal(plain),
  open: (sealed: string) => current.open(sealed),
};

/** Deletes the key of the local copy: what is left of the copy cannot be read any more. */
export async function forgetLocalKey(): Promise<void> {
  await tauriShell.secretDelete(LOCAL_KEY).catch(() => undefined);
  // The next sign-in makes a new key; the one held in memory must not outlive the one in the key store.
  current = makeSealer();
}

/** Id of the account of the last session: the app opens on its copy when the server cannot be reached at start. */
const ACCOUNT_KEY = 'nexus-mail.account';

export function rememberAccount(storage: Pick<Storage, 'setItem'>, accountId: string): void {
  try {
    storage.setItem(ACCOUNT_KEY, accountId);
  } catch {
    // Without storage the app cannot start offline next time; nothing else depends on it.
  }
}

export function rememberedAccount(storage: Pick<Storage, 'getItem'>): string | null {
  try {
    return storage.getItem(ACCOUNT_KEY);
  } catch {
    return null;
  }
}

export function forgetRememberedAccount(storage: Pick<Storage, 'removeItem'>): void {
  try {
    storage.removeItem(ACCOUNT_KEY);
  } catch {
    // Nothing was kept.
  }
}

/** The copy of the account on this computer and what works on it: mail, outbox, calendar, contacts, notes. */
export interface Replica {
  accountId: string;
  store: EncryptedStore<IndexedDbStore>;
  engine: SyncEngine;
  repository: MailRepository;
  outbox: MessageOutbox;
  /** Null for a delegated mailbox: calendar, contacts and notes belong to the person's own mailbox. */
  collaboration: Collaboration | null;
}

/** Opens the copy of the account (IndexedDB of the WebView, one database per mailbox). */
export async function openReplica(
  account: MailAccount,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  options: { mailOnly?: boolean; readFeed?: (url: string) => Promise<string> } = {},
): Promise<Replica> {
  const store = new EncryptedStore(await IndexedDbStore.open(indexedDB, account.mail.accountId), localSealer);
  // A copy made before sealing is sealed once; the flag says it was done.
  const sealedFlag = `nexus-mail.sealed.${account.mail.accountId}`;
  if (storage.getItem(sealedFlag) === null) {
    await store.sealExisting();
    storage.setItem(sealedFlag, '1');
  }
  const engine = new SyncEngine(account.mail, store);
  const repository = new MailRepository(account.mail, engine, store, engineBodies(engine, store));
  repository.online = !account.offline;
  const feeds = {
    storage,
    // Calendars published on the web come through the server (ADR-0077); without a reader none are shown.
    readFeed: options.readFeed ?? (() => Promise.reject(new Error('no reader of calendars from the web'))),
  };
  const collaboration = options.mailOnly
    ? null
    : account.offline
      ? offlineCollaboration(store, feeds)
      : await createCollaboration(
        account.client,
        store,
        {
          calendar: await account.calendar().catch(() => null),
          contacts: await account.contacts().catch(() => null),
          notes: await account.notes(),
        },
        feeds,
      );
  return { accountId: account.mail.accountId, store, engine, repository, outbox: new MessageOutbox(store), collaboration };
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    const deleting = indexedDB.deleteDatabase(name);
    deleting.onsuccess = () => {
      resolve();
    };
    deleting.onerror = () => {
      resolve();
    };
    deleting.onblocked = () => {
      resolve();
    };
  });
}

/** Deletes the copy of a mailbox, when the person signs out; a copy that cannot be deleted must not block signing out. */
export async function deleteReplica(accountId: string): Promise<void> {
  const names = new Set([IndexedDbStore.databaseName(accountId)]);
  // Delegated mailboxes the person opened have copies of their own.
  const known = (await indexedDB.databases().catch(() => [])) as { name?: string }[];
  known
    .map((entry) => entry.name)
    .filter((name): name is string => name?.startsWith(IndexedDbStore.databaseName('')) === true)
    .forEach((name) => names.add(name));
  await Promise.all([...names].map(deleteDatabase));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
