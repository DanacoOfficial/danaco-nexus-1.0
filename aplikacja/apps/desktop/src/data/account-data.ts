import type { MailAccount } from '@nexus-mail/client-core';
import { type Category, type Identity, JmapNetworkError } from '@nexus-mail/jmap-client';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

function remembered<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function remember(storage: Storage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage the next offline start has nothing to show here; nothing else depends on it.
  }
}

/** Sender identities of a mailbox; without a connection, the ones of the last time they were read. */
export async function loadIdentities(account: MailAccount, storage: Storage): Promise<Identity[]> {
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
export async function loadCategories(account: MailAccount, storage: Storage): Promise<Category[]> {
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
