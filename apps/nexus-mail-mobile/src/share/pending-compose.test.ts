// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/share/pending-compose.test.ts
// Responsibility:   Implements pending-compose.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { hand, take } from './pending-compose';

describe('pending compose', () => {
  it('hands the fields over once', () => {
    expect(take()).toBeNull();
    hand({ subject: 'Temat' }, [{ path: '/a', name: 'a', type: 't' }]);
    expect(take()).toEqual({ fields: { subject: 'Temat' }, files: [{ path: '/a', name: 'a', type: 't' }] });
    expect(take()).toBeNull();
  });

  it('defaults to no files', () => {
    hand({ to: 'a@x.pl' });
    expect(take()?.files).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
