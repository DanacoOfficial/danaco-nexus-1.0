import type { Category, Identity } from '@nexus-mail/jmap-client';
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import type { MailAccount } from '../account.js';

/** Small key-value storage of the app (`localStorage` on the desktop, the key-value store of the phone). */
export interface KeyValueStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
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
