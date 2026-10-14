import type { SecureStore } from '@nexus-mail/client-core';
import type { Shell } from './shell.js';

/** Name of the single entry the shell keeps in the system key store (`secrets.rs` allows nothing else). */
export const TOKENS_ENTRY = 'tokens';

/** The session keeps one record of tokens; whatever key it asks for, it lands in that entry. */
export function shellSecureStore(
  shell: Pick<Shell, 'secretGet' | 'secretSet' | 'secretDelete'>,
): SecureStore {
  return {
    getItemAsync: () => shell.secretGet(TOKENS_ENTRY),
    setItemAsync: (_key, value) => shell.secretSet(TOKENS_ENTRY, value),
    deleteItemAsync: () => shell.secretDelete(TOKENS_ENTRY),
  };
}
