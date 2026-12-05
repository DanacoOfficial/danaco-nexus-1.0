// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-account-center/src/server/cookies.test.ts
// Responsibility:   Implements cookies.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { cookieNames, LOGIN_COOKIE, SESSION_COOKIE } from '@nexus-mail/bff';
import { describe, expect, it } from 'vitest';
import { BASE_PATH, withBasePath } from '../base-path';
import { COOKIES } from './cookies';

describe('settings on the webmail host', () => {
  it('has cookie names of its own, apart from the webmail and the admin portal', () => {
    expect(cookieNames()).toEqual({ session: SESSION_COOKIE, login: LOGIN_COOKIE });
    expect(COOKIES).toEqual({ session: '__Host-nm_ustawienia_session', login: '__Host-nm_ustawienia_login' });
    expect(cookieNames('admin').session).not.toBe(COOKIES.session);
    expect(() => cookieNames('Zła nazwa')).toThrow('Invalid application name');
  });

  it('calls its own routes under the base path', () => {
    expect(BASE_PATH).toBe('/ustawienia');
    expect(withBasePath('/api/mailboxes')).toBe('/ustawienia/api/mailboxes');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
