// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/uploads.test.ts
// Responsibility:   Implements uploads.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { memoryLedger } from './uploads.js';

describe('memoryLedger', () => {
  it('keeps the chunks stored for a file and forgets them on request', async () => {
    const ledger = memoryLedger();
    expect(await ledger.get('a')).toBeNull();
    await ledger.set('a', { chunkSize: 10, blobIds: ['b1'] });
    expect(await ledger.get('a')).toEqual({ chunkSize: 10, blobIds: ['b1'] });
    await ledger.delete('a');
    expect(await ledger.get('a')).toBeNull();
  });

  it('stores a copy, so a later change of the entry does not change what was kept', async () => {
    const ledger = memoryLedger();
    const entry = { chunkSize: 10, blobIds: ['b1'] };
    await ledger.set('a', entry);
    entry.blobIds.push('b2');
    expect(await ledger.get('a')).toEqual({ chunkSize: 10, blobIds: ['b1'] });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
