// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/appearance.ts
// Responsibility:   Implements appearance.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
export const THEME_NAMES = ['light', 'dark', 'amoled', 'midnight'] as const;
export type ThemeName = (typeof THEME_NAMES)[number];
export type ThemeChoice = ThemeName | 'system';

/** The theme to show: the chosen one, or the light/dark one of the system. */
export function effectiveTheme(choice: ThemeChoice, systemScheme: string | null | undefined): ThemeName {
  if (choice !== 'system') return choice;
  return systemScheme === 'dark' ? 'dark' : 'light';
}

/** Style of the status bar that stays readable on the theme's canvas. */
export function statusBarStyle(name: ThemeName): 'light' | 'dark' {
  return name === 'light' ? 'dark' : 'light';
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
