// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/secure-store.test.ts
// Responsibility:   Implements secure-store.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { shellSecureStore, TOKENS_ENTRY } from './secure-store.js';

describe('shellSecureStore', () => {
  it('keeps every record in the one entry the shell allows', async () => {
    const shell = {
      secretGet: vi.fn(() => Promise.resolve('value')),
      secretSet: vi.fn(() => Promise.resolve()),
      secretDelete: vi.fn(() => Promise.resolve()),
    };
    const store = shellSecureStore(shell);
    expect(await store.getItemAsync('nexus-mail.tokens')).toBe('value');
    await store.setItemAsync('anything', 'v');
    await store.deleteItemAsync('anything');
    expect(shell.secretGet).toHaveBeenCalledWith(TOKENS_ENTRY);
    expect(shell.secretSet).toHaveBeenCalledWith(TOKENS_ENTRY, 'v');
    expect(shell.secretDelete).toHaveBeenCalledWith(TOKENS_ENTRY);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
