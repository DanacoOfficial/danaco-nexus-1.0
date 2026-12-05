// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/search.test.ts
// Responsibility:   Implements search.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { MemoryStore } from '@nexus-mail/sync';
import { describe, expect, it } from 'vitest';
import { freeTextOf, ProtectedIndex, withoutFreeText } from './search.js';

describe('ProtectedIndex', () => {
  it('finds a message by words of its opened text, in any order, and forgets a removed one', async () => {
    const index = new ProtectedIndex(new MemoryStore());
    await index.note('e1', 'Umowa  na dostawę\nzostanie podpisana w piątek');
    await index.note('e2', 'Zupełnie inna sprawa');
    expect(await index.match('piątek umowa')).toEqual(['e1']);
    expect(await index.match('sprawa')).toEqual(['e2']);
    expect(await index.match('nic takiego')).toEqual([]);
    await index.remove(['e1']);
    expect(await index.match('umowa')).toEqual([]);
  });

  it('does not keep an empty text', async () => {
    const index = new ProtectedIndex(new MemoryStore());
    await index.note('e1', '   ');
    expect(await index.match('a')).toEqual([]);
  });
});

describe('free text of a filter', () => {
  it('collects the words of text and body conditions and leaves the rest for the local filter', () => {
    const filter = {
      operator: 'AND' as const,
      conditions: [{ text: 'umowa' }, { inMailbox: 'm1' }, { body: 'piątek' }],
    };
    expect(freeTextOf(filter)).toBe('umowa piątek');
    expect(withoutFreeText(filter)).toEqual({ operator: 'AND', conditions: [{ inMailbox: 'm1' }] });
    expect(freeTextOf({ inMailbox: 'm1' })).toBeNull();
    expect(freeTextOf(null)).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
