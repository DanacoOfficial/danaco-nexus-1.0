const KEY = 'nm-last-session';

export interface MailAccountInfo {
  id: string;
  name: string;
  personal: boolean;
}

export interface LastSession {
  accountId: string;
  accounts: MailAccountInfo[];
}

/** Remembers which accounts the session had, so the app can open its local copy without the server. */
export function rememberSession(session: LastSession, storage: Pick<Storage, 'setItem'>): void {
  try {
    storage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Without browser storage the app simply cannot start offline.
  }
}

export function recallSession(storage: Pick<Storage, 'getItem'>): LastSession | null {
  try {
    const stored = storage.getItem(KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as Partial<LastSession>;
    if (typeof parsed.accountId !== 'string' || !Array.isArray(parsed.accounts)) return null;
    return { accountId: parsed.accountId, accounts: parsed.accounts };
  } catch {
    return null;
  }
}

export function forgetSession(storage: Pick<Storage, 'removeItem'>): void {
  try {
    storage.removeItem(KEY);
  } catch {
    // Nothing stored that could be removed.
  }
}
