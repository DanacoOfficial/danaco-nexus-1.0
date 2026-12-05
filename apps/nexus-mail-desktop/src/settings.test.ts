// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/settings.test.ts
// Responsibility:   Implements settings.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, effectiveLocale, effectiveTheme, loadSettings, saveSettings } from './settings.js';

function store(initial?: string) {
  const values = new Map<string, string>(initial === undefined ? [] : [['nexus-mail.settings', initial]]);
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe('loadSettings', () => {
  it('uses the defaults for an empty or broken store', () => {
    expect(loadSettings(store())).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(store('{nie json'))).toEqual(DEFAULT_SETTINGS);
    expect(
      loadSettings({
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => undefined,
      }),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid fields and replaces invalid ones', () => {
    expect(
      loadSettings(store('{"theme":"amoled","locale":"en","closeToTray":false,"notifications":false}')),
    ).toEqual({
      theme: 'amoled',
      locale: 'en',
      closeToTray: false,
      notifications: false,
      // The custom shortcuts were added to the settings later; a stored record without them has none.
      shortcuts: {},
    });
    expect(
      loadSettings(store('{"theme":"neon","locale":"de","closeToTray":"tak","notifications":1}')),
    ).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(store('{"theme":"system","locale":"system"}'))).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips through saveSettings and survives a store that refuses writes', () => {
    const target = store();
    saveSettings(target, { ...DEFAULT_SETTINGS, theme: 'midnight' });
    expect(loadSettings(target).theme).toBe('midnight');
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
  });
});

describe('effective choices', () => {
  it('follows the system theme only when asked to', () => {
    expect(effectiveTheme({ theme: 'system' }, true)).toBe('dark');
    expect(effectiveTheme({ theme: 'system' }, false)).toBe('light');
    expect(effectiveTheme({ theme: 'midnight' }, false)).toBe('midnight');
  });

  it('picks the language from the system list, Polish by default', () => {
    expect(effectiveLocale({ locale: 'system' }, ['en-GB', 'pl'])).toBe('en');
    expect(effectiveLocale({ locale: 'system' }, ['de-DE'])).toBe('pl');
    expect(effectiveLocale({ locale: 'system' }, [])).toBe('pl');
    expect(effectiveLocale({ locale: 'en' }, ['pl'])).toBe('en');
  });
});

describe('shortcuts in the settings', () => {
  it('keeps the bindings the person changed and drops the ones that are not valid keys', () => {
    const loaded = loadSettings(store('{"shortcuts":{"compose":"n","reply":"ctrl+alt+shift+x y z w","delete":5}}'));
    expect(loaded.shortcuts).toEqual({ compose: 'n' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
