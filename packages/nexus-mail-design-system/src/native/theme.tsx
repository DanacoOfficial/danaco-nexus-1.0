// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/theme.tsx
// Responsibility:   Implements theme.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { StyleSheet } from 'react-native';

/** One theme of `dist/native/tokens.js`: token path to a string or a number. */
export type NativeTokens = Readonly<Record<string, string | number>>;

export interface NativeTheme {
  name: string;
  /** True for every theme except `light`; selects the dark variant of images. */
  dark: boolean;
  color: {
    canvas: string;
    surface: string;
    raised: string;
    subtle: string;
    selected: string;
    hover: string;
    scrim: string;
    dangerSubtle: string;
    successSubtle: string;
    warningSubtle: string;
    text: string;
    textSecondary: string;
    textTertiary: string;
    textAccent: string;
    textDanger: string;
    textSuccess: string;
    textWarning: string;
    accent: string;
    accentHover: string;
    onAccent: string;
    border: string;
    borderStrong: string;
    focus: string;
  };
  space: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
    6: number;
    8: number;
    10: number;
    12: number;
  };
  radius: { sm: number; md: number; lg: number; xl: number; full: number };
  fontSize: { xs: number; sm: number; md: number; lg: number; xl: number; '2xl': number };
  fontWeight: { regular: '400'; medium: '500'; semibold: '600'; bold: '700' };
  fontFamily: string;
  /** Touch target sizes; interactive components use at least `control.lg` (44). */
  control: { xs: number; sm: number; md: number; lg: number };
}

function text(tokens: NativeTokens, path: string): string {
  const value = tokens[path];
  if (typeof value !== 'string') throw new Error(`Token ${path} is missing or not a string`);
  return value;
}

function number(tokens: NativeTokens, path: string): number {
  const value = tokens[path];
  if (typeof value !== 'number') throw new Error(`Token ${path} is missing or not a number`);
  return value;
}

/** Resolves the tokens of one theme into the typed roles the components use. */
export function createNativeTheme(name: string, tokens: NativeTokens): NativeTheme {
  const color = (path: string) => text(tokens, `theme.${path}`);
  const space = (step: keyof NativeTheme['space']) => number(tokens, `space.${step}`);
  return {
    name,
    dark: name !== 'light',
    color: {
      canvas: color('bg.canvas'),
      surface: color('bg.surface'),
      raised: color('bg.raised'),
      subtle: color('bg.subtle'),
      selected: color('bg.selected'),
      hover: color('bg.hover'),
      scrim: color('bg.scrim'),
      dangerSubtle: color('bg.dangerSubtle'),
      successSubtle: color('bg.successSubtle'),
      warningSubtle: color('bg.warningSubtle'),
      text: color('text.primary'),
      textSecondary: color('text.secondary'),
      textTertiary: color('text.tertiary'),
      textAccent: color('text.accent'),
      textDanger: color('text.danger'),
      textSuccess: color('text.success'),
      textWarning: color('text.warning'),
      accent: color('accent.fill'),
      accentHover: color('accent.fillHover'),
      onAccent: color('accent.onFill'),
      border: color('border.default'),
      borderStrong: color('border.strong'),
      focus: color('border.focus'),
    },
    space: {
      1: space(1),
      2: space(2),
      3: space(3),
      4: space(4),
      5: space(5),
      6: space(6),
      8: space(8),
      10: space(10),
      12: space(12),
    },
    radius: {
      sm: number(tokens, 'radius.sm'),
      md: number(tokens, 'radius.md'),
      lg: number(tokens, 'radius.lg'),
      xl: number(tokens, 'radius.xl'),
      full: number(tokens, 'radius.full'),
    },
    fontSize: {
      xs: number(tokens, 'font.size.xs'),
      sm: number(tokens, 'font.size.sm'),
      md: number(tokens, 'font.size.md'),
      lg: number(tokens, 'font.size.lg'),
      xl: number(tokens, 'font.size.xl'),
      '2xl': number(tokens, 'font.size.2xl'),
    },
    fontWeight: { regular: '400', medium: '500', semibold: '600', bold: '700' },
    fontFamily: text(tokens, 'font.family.sans'),
    control: {
      xs: number(tokens, 'size.control.xs'),
      sm: number(tokens, 'size.control.sm'),
      md: number(tokens, 'size.control.md'),
      lg: number(tokens, 'size.control.lg'),
    },
  };
}

const ThemeContext = createContext<NativeTheme | null>(null);

export interface ThemeProviderProps {
  theme: NativeTheme;
  children: ReactNode;
}

export function ThemeProvider({ theme, children }: ThemeProviderProps) {
  return <ThemeContext value={theme}>{children}</ThemeContext>;
}

export function useTheme(): NativeTheme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside <ThemeProvider>');
  return theme;
}

/** Styles built once per theme; pass a module-level factory so the memo is stable. */
export function useStyles<T extends StyleSheet.NamedStyles<T>>(factory: (theme: NativeTheme) => T): T {
  const theme = useTheme();
  return useMemo(() => StyleSheet.create(factory(theme)), [theme, factory]);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
