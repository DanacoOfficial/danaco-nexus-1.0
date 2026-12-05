// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-tokens/src/contrast.ts
// Responsibility:   Implements contrast.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * WCAG 2.2 contrast utilities and the list of foreground/background pairs every theme must
 * satisfy. The pair list is the contract between the token set and the components: a component
 * may only place a foreground token on a background token that appears here.
 */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function parseHex(hex: string): Rgba {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/i.exec(hex);
  if (!match) {
    throw new Error(`Unsupported color format: ${hex}`);
  }
  const [, r, g, b, a] = match as unknown as [string, string, string, string, string | undefined];
  return {
    r: Number.parseInt(r, 16),
    g: Number.parseInt(g, 16),
    b: Number.parseInt(b, 16),
    a: a === undefined ? 1 : Number.parseInt(a, 16) / 255,
  };
}

/** Alpha-composites `top` over an opaque `bottom`, as the browser paints it. */
export function composite(top: Rgba, bottom: Rgba): Rgba {
  const mix = (t: number, b: number) => Math.round(t * top.a + b * (1 - top.a));
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
}

const channel = (value: number) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

export function relativeLuminance(color: Rgba): number {
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

export function contrastRatio(foreground: string, background: string): number {
  const bg = parseHex(background);
  if (bg.a !== 1) {
    throw new Error(`Background must be opaque: ${background}`);
  }
  const fg = composite(parseHex(foreground), bg);
  const [light, dark] = [relativeLuminance(fg), relativeLuminance(bg)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

export interface ContrastPair {
  foreground: string;
  background: string;
  /** 4.5 for text (WCAG 1.4.3), 3 for UI component boundaries and focus indicators (1.4.11). */
  minimum: 4.5 | 3;
}

const surfaces = [
  'color.bg.canvas',
  'color.bg.surface',
  'color.bg.surface-raised',
  'color.bg.surface-sunken',
];
const statuses = ['danger', 'warning', 'success', 'info'];

export const requiredPairs: readonly ContrastPair[] = [
  ...['color.fg.default', 'color.fg.muted', 'color.fg.subtle', 'color.accent.fg'].flatMap((fg) =>
    surfaces.map((bg) => ({ foreground: fg, background: bg, minimum: 4.5 as const })),
  ),
  ...['color.accent.default', 'color.accent.hover', 'color.accent.active'].map((bg) => ({
    foreground: 'color.fg.on-accent',
    background: bg,
    minimum: 4.5 as const,
  })),
  { foreground: 'color.accent.on-subtle', background: 'color.accent.subtle', minimum: 4.5 },
  { foreground: 'color.fg.inverse', background: 'color.bg.inverse', minimum: 4.5 },
  ...statuses.flatMap((s) => [
    {
      foreground: `color.status.${s}.fg`,
      background: `color.status.${s}.bg`,
      minimum: 4.5 as const,
    },
    { foreground: `color.status.${s}.fg`, background: 'color.bg.surface', minimum: 4.5 as const },
    { foreground: `color.status.${s}.fg`, background: 'color.bg.canvas', minimum: 4.5 as const },
    {
      foreground: `color.status.${s}.on-solid`,
      background: `color.status.${s}.solid`,
      minimum: 4.5 as const,
    },
  ]),
  ...surfaces.slice(0, 3).flatMap((bg) => [
    { foreground: 'color.border.strong', background: bg, minimum: 3 as const },
    { foreground: 'color.border.focus', background: bg, minimum: 3 as const },
    { foreground: 'color.accent.default', background: bg, minimum: 3 as const },
  ]),
];

export interface ContrastResult extends ContrastPair {
  theme: string;
  ratio: number;
  passes: boolean;
}

export function evaluateTheme(theme: string, colors: Record<string, string>): ContrastResult[] {
  return requiredPairs.map((pair) => {
    const fg = colors[pair.foreground];
    const bg = colors[pair.background];
    if (fg === undefined || bg === undefined) {
      throw new Error(
        `Theme ${theme} is missing ${fg === undefined ? pair.foreground : pair.background}`,
      );
    }
    const ratio = contrastRatio(fg, bg);
    return { ...pair, theme, ratio, passes: ratio >= pair.minimum };
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
