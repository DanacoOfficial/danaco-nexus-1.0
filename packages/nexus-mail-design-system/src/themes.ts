// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/themes.ts
// Responsibility:   Implements themes.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import primitives from '../tokens/primitives.tokens.json' with { type: 'json' };
import amoled from '../tokens/themes/amoled.tokens.json' with { type: 'json' };
import dark from '../tokens/themes/dark.tokens.json' with { type: 'json' };
import light from '../tokens/themes/light.tokens.json' with { type: 'json' };
import midnight from '../tokens/themes/midnight.tokens.json' with { type: 'json' };
import { WCAG_AA_NON_TEXT, WCAG_AA_TEXT } from './contrast.js';
import { resolveTokens, type ResolvedToken, type TokenTree } from './tokens.js';

export const THEME_NAMES = ['light', 'dark', 'amoled', 'midnight'] as const;
export type ThemeName = (typeof THEME_NAMES)[number];

const THEME_SOURCES: Record<ThemeName, TokenTree> = { light, dark, amoled, midnight };

export function resolveTheme(name: ThemeName): Map<string, ResolvedToken> {
  return resolveTokens(primitives, THEME_SOURCES[name]);
}

export interface ContrastRequirement {
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
}

const TEXT_ROLES = ['primary', 'secondary', 'tertiary', 'accent', 'danger', 'success', 'warning'] as const;
const BACKGROUNDS = ['canvas', 'surface', 'raised', 'subtle', 'selected', 'hover'] as const;

/** Status roles also have a subtle background (`bg.<role>Subtle`) for badges and toasts. */
const STATUS_ROLES = ['danger', 'success', 'warning'] as const;

/** Every text role must be readable on every background a component can place it on. */
export const CONTRAST_REQUIREMENTS: readonly ContrastRequirement[] = [
  ...TEXT_ROLES.flatMap((role) =>
    BACKGROUNDS.map((background) => ({
      foreground: `theme.text.${role}`,
      background: `theme.bg.${background}`,
      minimum: WCAG_AA_TEXT,
    })),
  ),
  ...STATUS_ROLES.flatMap((role) =>
    ['primary', role].map((text) => ({
      foreground: `theme.text.${text}`,
      background: `theme.bg.${role}Subtle`,
      minimum: WCAG_AA_TEXT,
    })),
  ),
  { foreground: 'theme.accent.onFill', background: 'theme.accent.fill', minimum: WCAG_AA_TEXT },
  { foreground: 'theme.accent.onFill', background: 'theme.accent.fillHover', minimum: WCAG_AA_TEXT },
  ...BACKGROUNDS.flatMap((background) => [
    { foreground: 'theme.border.focus', background: `theme.bg.${background}`, minimum: WCAG_AA_NON_TEXT },
    { foreground: 'theme.border.strong', background: `theme.bg.${background}`, minimum: WCAG_AA_NON_TEXT },
    { foreground: 'theme.accent.fill', background: `theme.bg.${background}`, minimum: WCAG_AA_NON_TEXT },
  ]),
];

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
