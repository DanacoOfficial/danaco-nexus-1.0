// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-tokens/test/render.test.ts
// Responsibility:   Implements render.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import {
  reducedMotionOverrides,
  renderChromiumHeader,
  renderCss,
  renderTailwind,
  renderTypeScript,
  skColor,
  themeNames,
} from '../scripts/render.mjs';

type Token = {
  name: string;
  path: string[];
  type: string;
  value: string | number;
  original: unknown;
  themed: boolean;
};

const token = (path: string[], type: string, value: string | number, themed = false): Token => ({
  name: `nx-${path.join('-')}`,
  path,
  type,
  value,
  original: value,
  themed,
});

const themeTokens = (canvas: string): Token[] => [
  token(['space', '100'], 'dimension', '4px'),
  token(['radius', 'md'], 'dimension', '8px'),
  token(['size', 'toolbar'], 'dimension', '44px'),
  token(['palette', 'violet', '500'], 'color', '#7d6fff'),
  token(['font', 'family', 'sans'], 'fontFamily', 'system-ui'),
  token(['font', 'size', 'body'], 'dimension', '14px'),
  token(['font', 'line-height', 'body'], 'dimension', '20px'),
  token(['font', 'weight', 'medium'], 'fontWeight', 500),
  token(['motion', 'duration', 'fast'], 'duration', '120ms'),
  token(['motion', 'duration', 'slow'], 'duration', '300ms'),
  token(['motion', 'duration', 'deliberate'], 'duration', '450ms'),
  token(['motion', 'easing', 'standard'], 'cubicBezier', 'cubic-bezier(0.2, 0, 0, 1)'),
  token(['motion', 'distance', 'md'], 'dimension', '8px'),
  token(['motion', 'scale', 'enter'], 'number', 0.96),
  token(['motion', 'stagger'], 'duration', '30ms'),
  token(['z-index', 'modal'], 'number', 1400),
  token(['color', 'bg', 'canvas'], 'color', canvas, true),
  token(['color', 'shadow', 'key'], 'color', '#0000001f', true),
  token(['shadow', '1'], 'shadow', '0px 1px 2px 0px #0000001f', true),
  token(['elevation', 'card'], 'shadow', '0px 1px 2px 0px #0000001f', true),
];

const resolved = Object.fromEntries(
  themeNames.map((t, i) => [t, themeTokens(['#ffffff', '#1a1a1e', '#000000', '#131b29'][i]!)]),
);

describe('renderCss', () => {
  const css = renderCss(resolved);

  it('emits base tokens once on :root and themed tokens per theme selector', () => {
    expect(css.match(/--nx-space-100:/g)).toHaveLength(1);
    expect(css).toContain(":root,\n[data-nx-theme='light'] {\n  color-scheme: light;");
    expect(css).toContain(
      "[data-nx-theme='amoled'] {\n  color-scheme: dark;\n  --nx-color-bg-canvas: #000000;",
    );
    expect(css).toContain("[data-nx-theme='midnight']");
  });

  it('follows the OS dark preference when no theme is forced', () => {
    expect(css).toContain(
      '@media (prefers-color-scheme: dark) {\n  :root:not([data-nx-theme]) {\n    color-scheme: dark;\n    --nx-color-bg-canvas: #1a1a1e;',
    );
  });

  it('removes travel and scaling under reduced motion but keeps fades', () => {
    const block = css.slice(css.indexOf('prefers-reduced-motion'));
    expect(block).toContain('--nx-motion-distance-md: 0px;');
    expect(block).toContain('--nx-motion-scale-enter: 1;');
    expect(block).toContain('--nx-motion-stagger: 0ms;');
    expect(block).toContain('--nx-motion-duration-slow: var(--nx-motion-duration-moderate);');
    expect(block).not.toContain('--nx-motion-duration-fast');
  });

  it('tolerates missing themes', () => {
    expect(renderCss({})).toContain(':root {\n\n}');
  });
});

describe('reducedMotionOverrides', () => {
  it('ignores non-motion tokens', () => {
    expect(reducedMotionOverrides([token(['space', '100'], 'dimension', '4px')])).toBe('');
  });
});

describe('renderTailwind', () => {
  const css = renderTailwind(resolved.light!);

  it('maps utilities onto Nexus custom properties and clears Tailwind defaults', () => {
    expect(css).toContain('@theme inline {');
    expect(css).toContain('--color-*: initial;');
    expect(css).toContain('--color-bg-canvas: var(--nx-color-bg-canvas);');
    expect(css).toContain('--color-violet-500: var(--nx-palette-violet-500);');
    expect(css).toContain('--spacing-100: var(--nx-space-100);');
    expect(css).toContain('--radius-md: var(--nx-radius-md);');
    expect(css).toContain('--shadow-1: var(--nx-shadow-1);');
    expect(css).toContain('--shadow-card: var(--nx-elevation-card);');
    expect(css).toContain('--font-sans: var(--nx-font-family-sans);');
    expect(css).toContain('--text-body: var(--nx-font-size-body);');
    expect(css).toContain('--text-body--line-height: var(--nx-font-line-height-body);');
    expect(css).toContain('--font-weight-medium: var(--nx-font-weight-medium);');
    expect(css).toContain('--ease-standard: var(--nx-motion-easing-standard);');
  });

  it('does not expose shadow colors or unrelated groups as utilities', () => {
    expect(css).not.toContain('color-shadow');
    expect(css).not.toContain('z-index');
  });
});

describe('renderTypeScript', () => {
  const { js, dts } = renderTypeScript(resolved);

  it('exposes per-theme values, base values and CSS variable lookup', async () => {
    const mod = (await import(`data:text/javascript,${encodeURIComponent(js)}`)) as {
      themes: Record<string, Record<string, string>>;
      tokens: Record<string, string | number>;
      cssVar: (p: string) => string;
      tokenValue: (p: string, t?: string) => string | number;
    };
    expect(mod.themes.midnight!['color.bg.canvas']).toBe('#131b29');
    expect(mod.tokens['radius.md']).toBe('8px');
    expect(mod.cssVar('color.bg.canvas')).toBe('var(--nx-color-bg-canvas)');
    expect(() => mod.cssVar('color.nope')).toThrow('Unknown design token: color.nope');
    expect(mod.tokenValue('color.bg.canvas', 'dark')).toBe('#1a1a1e');
    expect(mod.tokenValue('color.bg.canvas')).toBe('#ffffff');
    expect(mod.tokenValue('radius.md')).toBe('8px');
    expect(() => mod.tokenValue('color.nope')).toThrow('Unknown design token: color.nope');
  });

  it('declares literal token path unions', () => {
    expect(dts).toContain("export type ThemeName = 'light' | 'dark' | 'amoled' | 'midnight';");
    expect(dts).toContain('| "color.bg.canvas"');
    expect(dts).toContain('| "radius.md"');
  });

  it('uses never for empty unions', () => {
    expect(renderTypeScript({}).dts).toContain('export type ThemedTokenPath =\n  | never;');
  });
});

describe('renderChromiumHeader', () => {
  const header = renderChromiumHeader(resolved);

  it('declares one SkColor table per theme and a lookup', () => {
    expect(header).toContain(
      'struct ColorTokens {\n  SkColor bg_canvas;\n  SkColor shadow_key;\n};',
    );
    expect(header).toContain('inline constexpr ColorTokens kMidnightColors = {');
    expect(header).toContain('.bg_canvas = SkColorSetARGB(0xff, 0x13, 0x1b, 0x29),');
    expect(header).toContain('.shadow_key = SkColorSetARGB(0x1f, 0x00, 0x00, 0x00),');
    expect(header).toContain('case Theme::kAmoled:\n      return kAmoledColors;');
  });

  it('emits layout constants in DIP and motion durations in milliseconds', () => {
    expect(header).toContain('inline constexpr int kRadiusMdDip = 8;');
    expect(header).toContain('inline constexpr int kSpace100Dip = 4;');
    expect(header).toContain('inline constexpr int kSizeToolbarDip = 44;');
    expect(header).toContain('inline constexpr int kMotionDurationFastMs = 120;');
    expect(header).not.toContain('kMotionEasing');
  });

  it('tolerates missing themes', () => {
    expect(renderChromiumHeader({})).toContain('struct ColorTokens {\n\n};');
  });
});

describe('skColor', () => {
  it('converts hex to SkColorSetARGB', () => {
    expect(skColor('#7D6FFF')).toBe('SkColorSetARGB(0xff, 0x7d, 0x6f, 0xff)');
    expect(skColor('#00000080')).toBe('SkColorSetARGB(0x80, 0x00, 0x00, 0x00)');
    expect(() => skColor('red')).toThrow('Not a hex color: red');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
