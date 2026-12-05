// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/calendar/patch.test.ts
// Responsibility:   Implements patch.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { changesBetween } from './patch.js';

describe('changesBetween', () => {
  it('lists changed, added and removed properties', () => {
    expect(
      changesBetween(
        { id: 'e1', uid: 'u', title: 'A', duration: 'PT1H', locations: { l: { name: 'x' } } },
        { title: 'B', duration: 'PT1H', description: 'opis' },
      ),
    ).toEqual({ title: 'B', description: 'opis', locations: null });
  });

  it('compares nested values by content and leaves server properties alone', () => {
    expect(
      changesBetween(
        { participants: { p: { name: 'A' } }, updated: '1', created: '0' },
        { participants: { p: { name: 'A' } }, updated: '2', uid: 'nowy' },
      ),
    ).toEqual({});
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
