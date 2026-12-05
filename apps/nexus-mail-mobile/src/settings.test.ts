// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/settings.test.ts
// Responsibility:   Implements settings.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, effectiveLocale, loadSettings, saveSettings } from './settings';

const store = (initial?: string) => {
  const values = new Map<string, string>(initial === undefined ? [] : [['nexus-mail.settings', initial]]);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
};

describe('settings', () => {
  it('falls back to the defaults for missing, broken or unknown values', () => {
    expect(loadSettings(store())).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(store('{zle'))).toEqual(DEFAULT_SETTINGS);
    expect(
      loadSettings(store('{"theme":"neon","locale":"de","notifications":"tak","biometricLock":1}')),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values and round-trips', () => {
    const target = store();
    saveSettings(target, { theme: 'amoled', locale: 'en', notifications: false, biometricLock: true });
    expect(loadSettings(target)).toEqual({
      theme: 'amoled',
      locale: 'en',
      notifications: false,
      biometricLock: true,
    });
    expect(() => {
      saveSettings(
        {
          getItem: () => null,
          setItem: () => {
            throw new Error('full');
          },
        },
        DEFAULT_SETTINGS,
      );
    }).not.toThrow();
    expect(
      loadSettings({
        getItem: () => {
          throw new Error('x');
        },
        setItem: () => undefined,
      }),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it('picks the language from the device, Polish by default', () => {
    expect(effectiveLocale({ locale: 'system' }, 'en-GB')).toBe('en');
    expect(effectiveLocale({ locale: 'system' }, 'pl-PL')).toBe('pl');
    expect(effectiveLocale({ locale: 'system' }, undefined)).toBe('pl');
    expect(effectiveLocale({ locale: 'en' }, 'pl-PL')).toBe('en');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
