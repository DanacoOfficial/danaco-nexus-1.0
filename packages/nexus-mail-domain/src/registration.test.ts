// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/registration.test.ts
// Responsibility:   Implements registration.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { registrationUrl } from './registration.js';

describe('registrationUrl', () => {
  it('sends the person to the registration page of Home and on to the sign-in request of the app', () => {
    const request = 'https://home.example/oauth/authorize?response_type=code&client_id=nexus-mail-desktop&state=s';
    const url = new URL(registrationUrl(request));
    expect(url.origin + url.pathname).toBe('https://home.example/create-account');
    expect(url.searchParams.get('next')).toBe('/oauth/authorize?response_type=code&client_id=nexus-mail-desktop&state=s');
  });

  it('does not cut a request that is too long for Home: the registration page alone', () => {
    const request = `https://home.example/oauth/authorize?state=${'x'.repeat(600)}`;
    expect(registrationUrl(request)).toBe('https://home.example/create-account');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
