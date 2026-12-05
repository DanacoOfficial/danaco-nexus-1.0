// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/config.test.ts
// Responsibility:   Implements config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { DESKTOP_IDENTITY, desktopEndpoints } from './config.js';

describe('desktopEndpoints', () => {
  it('uses the desktop client of Nexus Home and the production servers', () => {
    expect(desktopEndpoints({})).toMatchObject({
      clientId: 'nexus-mail-desktop',
      redirectUri: DESKTOP_IDENTITY.redirectUri,
      issuer: 'https://danaco-nexus.pl',
      sessionUrl: 'https://mail.danaco-nexus.pl/.well-known/jmap',
    });
  });

  it('reads the development overrides and names the variable that is wrong', () => {
    expect(desktopEndpoints({ VITE_NEXUS_URL: 'http://127.0.0.1:12080' }).sessionUrl).toBe(
      'http://127.0.0.1:12080/.well-known/jmap',
    );
    expect(() => desktopEndpoints({ VITE_NEXUS_ISSUER: 'http://example.com' })).toThrow('VITE_NEXUS_ISSUER');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
