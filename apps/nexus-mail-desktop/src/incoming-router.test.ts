// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/incoming-router.test.ts
// Responsibility:   Implements incoming-router.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import { routeIncoming } from './incoming-router.js';

describe('routeIncoming', () => {
  it('sends each kind to its handler', async () => {
    const handlers = { mailto: vi.fn(), authCallback: vi.fn(), file: vi.fn() };
    await routeIncoming({ kind: 'mailto', url: 'mailto:a@x.pl' }, handlers);
    await routeIncoming(
      { kind: 'authCallback', url: 'pl.danaco-core.nexus-mail://callback?code=1' },
      handlers,
    );
    await routeIncoming({ kind: 'file', path: '/tmp/a.eml', extension: 'eml' }, handlers);
    expect(handlers.mailto).toHaveBeenCalledWith('mailto:a@x.pl');
    expect(handlers.authCallback).toHaveBeenCalledWith('pl.danaco-core.nexus-mail://callback?code=1');
    expect(handlers.file).toHaveBeenCalledWith('/tmp/a.eml', 'eml');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
