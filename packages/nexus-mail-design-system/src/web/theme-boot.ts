// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/theme-boot.ts
// Responsibility:   Implements theme-boot.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/*
 * Theme data and the script that sets the theme before the page paints. This file has no client
 * directive on purpose: server layouts (Next.js) read the script as a plain string.
 */

export const THEMES = ['light', 'dark', 'amoled', 'midnight'] as const;
export type Theme = (typeof THEMES)[number];

/** Storage key shared by the webmail, the settings and the administration portal, so one choice follows the person. */
export const THEME_STORAGE_KEY = 'nm-theme';

/**
 * Inline script for `<head>`: applies the stored theme when it is one of the four known ones, otherwise
 * the dark theme for a dark system preference. It sets `data-theme` on the root element, as `applyTheme` does.
 */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(${JSON.stringify(THEMES)}.indexOf(t)>-1)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark'}catch(e){}`;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
