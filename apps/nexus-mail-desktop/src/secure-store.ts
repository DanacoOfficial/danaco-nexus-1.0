// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/secure-store.ts
// Responsibility:   Implements secure-store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { SecureStore } from '@nexus-mail/client-core';
import type { Shell } from './shell.js';

/** Name of the single entry the shell keeps in the system key store (`keyring_store.rs` allows nothing else). */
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
