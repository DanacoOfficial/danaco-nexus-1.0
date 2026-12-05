// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/home-links.test.ts
// Responsibility:   Implements home-links.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { homeRegistrationUrl, homeSecurityUrl } from './home-links.js';

describe('homeSecurityUrl', () => {
  it('points at the security section of the account page', () => {
    expect(homeSecurityUrl('https://danaco-nexus.pl/account')).toBe('https://danaco-nexus.pl/account#bezpieczenstwo');
  });

  it('replaces another section and keeps the query', () => {
    expect(homeSecurityUrl('https://home.example.com/account?lang=pl#profil')).toBe(
      'https://home.example.com/account?lang=pl#bezpieczenstwo',
    );
  });
});

describe('homeRegistrationUrl', () => {
  it('points at the registration page on the host of the account page', () => {
    expect(homeRegistrationUrl('https://danaco-nexus.pl/account')).toBe('https://danaco-nexus.pl/create-account');
    expect(homeRegistrationUrl('https://home.example.com/account?lang=pl#profil')).toBe(
      'https://home.example.com/create-account',
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
