// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/i18n/messages.test.ts
// Responsibility:   Implements messages.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { localeFromLanguage, messages } from './messages';

describe('interface texts', () => {
  it('picks the language from Accept-Language, Polish by default', () => {
    expect(localeFromLanguage('en-GB,en;q=0.9')).toBe('en');
    expect(localeFromLanguage('pl-PL')).toBe('pl');
    expect(localeFromLanguage(null)).toBe('pl');
    expect(localeFromLanguage(undefined)).toBe('pl');
  });

  it('has the same keys in every language', () => {
    expect(Object.keys(messages('en')).sort()).toEqual(Object.keys(messages('pl')).sort());
    expect(messages('en').send).toBe('Send');
    expect(messages('pl').send).toBe('Wyślij');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
