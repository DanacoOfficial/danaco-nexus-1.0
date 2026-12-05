// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/streams.test.ts
// Responsibility:   Implements streams.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { lines, serverSentEvents } from './streams.js';
import { all, bytes } from './test-support/streams.js';

describe('lines', () => {
  it('splits across chunks, strips CR and keeps a last unterminated line', async () => {
    expect(await all(lines(bytes('ab\r\ncd\nżó', [1, 5, 9])))).toEqual(['ab', 'cd', 'żó']);
  });
});

describe('serverSentEvents', () => {
  it('joins data lines, reads event names and skips comments', async () => {
    const text = ': ping\nevent: delta\ndata: {"a":1}\n\ndata: one\ndata:two\n\n\ndata: last';
    expect(await all(serverSentEvents(bytes(text, [7, 20])))).toEqual([
      { event: 'delta', data: '{"a":1}' },
      { event: 'message', data: 'one\ntwo' },
      { event: 'message', data: 'last' },
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
