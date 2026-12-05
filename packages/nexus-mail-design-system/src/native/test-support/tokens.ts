// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/test-support/tokens.ts
// Responsibility:   Implements tokens.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { resolveTheme, type ThemeName } from '../../themes.js';
import type { NativeTokens } from '../theme.js';

const NUMBERS: Record<string, number> = {
  'space.1': 4,
  'space.2': 8,
  'space.3': 12,
  'space.4': 16,
  'space.5': 20,
  'space.6': 24,
  'space.8': 32,
  'space.10': 40,
  'space.12': 48,
  'radius.sm': 4,
  'radius.md': 8,
  'radius.lg': 12,
  'radius.xl': 20,
  'radius.full': 9999,
  'font.size.xs': 12,
  'font.size.sm': 13,
  'font.size.md': 14,
  'font.size.lg': 16,
  'font.size.xl': 20,
  'font.size.2xl': 24,
  'size.control.xs': 24,
  'size.control.sm': 28,
  'size.control.md': 36,
  'size.control.lg': 44,
};

/** Native token table of a theme: semantic colours from the sources, scales as in `dist/native/tokens.js`. */
export function fixtureTokens(name: ThemeName): NativeTokens {
  const table: Record<string, string | number> = { ...NUMBERS, 'font.family.sans': 'Figtree' };
  for (const [path, token] of resolveTheme(name)) {
    if (path.startsWith('theme.') && typeof token.value === 'string') table[path] = token.value;
  }
  return table;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
