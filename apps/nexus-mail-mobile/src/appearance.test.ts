// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/appearance.test.ts
// Responsibility:   Implements appearance.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { themes } from '@nexus-mail/design-system/native';
import { describe, expect, it } from 'vitest';
import { effectiveTheme, statusBarStyle, THEME_NAMES } from './appearance';

describe('appearance', () => {
  it('follows the system only when asked to', () => {
    expect(effectiveTheme('system', 'dark')).toBe('dark');
    expect(effectiveTheme('system', 'light')).toBe('light');
    expect(effectiveTheme('system', null)).toBe('light');
    expect(effectiveTheme('midnight', 'light')).toBe('midnight');
  });

  it('has tokens for each of the four themes, with touch targets of at least 44', () => {
    for (const name of THEME_NAMES) {
      expect(themes[name]['theme.bg.canvas']).toBeTypeOf('string');
      expect(themes[name]['theme.accent.fill']).toBeTypeOf('string');
      expect(themes[name]['size.control.lg']).toBeGreaterThanOrEqual(44);
    }
  });

  it('keeps the status bar readable', () => {
    expect(statusBarStyle('light')).toBe('dark');
    expect(statusBarStyle('amoled')).toBe('light');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
