import type { Identity } from '@nexus-mail/jmap-client';

const KEY = 'nm-identities';

/** Lets a message be written offline. */
export function rememberIdentities(list: readonly Identity[], storage: Pick<Storage, 'setItem'>): void {
  try {
    storage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Only writing offline is lost without browser storage.
  }
}

export function recallIdentities(storage: Pick<Storage, 'getItem'>): Identity[] {
  try {
    const stored = storage.getItem(KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? (parsed as Identity[]) : [];
  } catch {
    return [];
  }
}
