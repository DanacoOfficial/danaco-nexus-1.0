// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/account-data.ts
// Responsibility:   Implements account-data.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Category, Identity, UserSettings } from '@nexus-mail/jmap-client';
import { JmapNetworkError, parseSettings } from '@nexus-mail/jmap-client';
import type { MailAccount } from '../account.js';

/** Small key-value storage of the app (`localStorage` on the desktop, the key-value store of the phone). */
export interface KeyValueStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

/** The keys under which the data of one account are kept in the small storage of the app. */
const REMEMBERED = ['identities', 'categories', 'settings'] as const;

/** Forgets what the app remembered of an account in its small storage (sign-out: nothing of the person stays). */
export function forgetRememberedData(storage: Pick<Storage, 'removeItem'>, accountId: string): void {
  for (const name of REMEMBERED) {
    try {
      storage.removeItem(`nexus-mail.${name}.${accountId}`);
    } catch {
      // Nothing was kept.
    }
  }
}

function remembered<T>(storage: KeyValueStorage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function remember(storage: KeyValueStorage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage the next offline start has nothing to show here; nothing else depends on it.
  }
}

/** Sender identities of a mailbox; without a connection, the ones of the last time they were read. */
export async function loadIdentities(account: MailAccount, storage: KeyValueStorage): Promise<Identity[]> {
  const key = `nexus-mail.identities.${account.mail.accountId}`;
  try {
    const list = (await account.mail.identities()).list;
    remember(storage, key, list);
    return list;
  } catch (error) {
    if (!(error instanceof JmapNetworkError)) throw error;
    return remembered<Identity[]>(storage, key, []);
  }
}

/** Categories of the person, from the account settings; without a connection, the ones read last. */
export async function loadCategories(account: MailAccount, storage: KeyValueStorage): Promise<Category[]> {
  const key = `nexus-mail.categories.${account.mail.accountId}`;
  try {
    const list = (await (await account.settings()).load()).categories;
    remember(storage, key, list);
    return list;
  } catch (error) {
    if (!(error instanceof JmapNetworkError)) throw error;
    return remembered<Category[]>(storage, key, []);
  }
}

/**
 * Preferences of the person kept in the account (sending, calendar, categories), the same in every client; without a
 * connection, the ones read last, and the defaults when there are none.
 */
export async function loadUserSettings(account: MailAccount, storage: KeyValueStorage): Promise<UserSettings> {
  const key = `nexus-mail.settings.${account.mail.accountId}`;
  try {
    const settings = await (await account.settings()).load();
    remember(storage, key, settings);
    return settings;
  } catch (error) {
    if (!(error instanceof JmapNetworkError)) throw error;
    return parseSettings(remembered<unknown>(storage, key, null));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
