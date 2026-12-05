// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/bytes.test.ts
// Responsibility:   Implements bytes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { fromBase64, toBase64 } from './bytes.js';

describe('base64', () => {
  it('round-trips binary data, also longer than one chunk', () => {
    const data = Uint8Array.from({ length: 70_000 }, (_, index) => index % 256);
    expect(fromBase64(toBase64(data))).toEqual(data);
  });

  it('encodes known values', () => {
    expect(toBase64(Uint8Array.from([72, 105]))).toBe('SGk=');
    expect(fromBase64('SGk=')).toEqual(Uint8Array.from([72, 105]));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
