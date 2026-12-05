// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/message-source.test.ts
// Responsibility:   Implements message-source.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { SOURCE_LIMIT, sourceText } from './message-source.js';

describe('sourceText', () => {
  it('gives a short source whole, without the note', () => {
    expect(sourceText(new TextEncoder().encode('Subject: x\r\n\r\nhi'), 'więcej w pliku')).toBe('Subject: x\r\n\r\nhi');
  });

  it('cuts a long source at the limit and adds the note', () => {
    const text = sourceText(new Uint8Array(SOURCE_LIMIT + 10).fill(97), 'więcej w pliku');
    expect(text.startsWith('a'.repeat(SOURCE_LIMIT))).toBe(true);
    expect(text.endsWith('\n\nwięcej w pliku')).toBe(true);
    expect(text.length).toBe(SOURCE_LIMIT + '\n\nwięcej w pliku'.length);
  });

  it('is empty for an empty message', () => {
    expect(sourceText(new Uint8Array(0), 'x')).toBe('');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
