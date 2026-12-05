// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/src/draw.ts
// Responsibility:   Implements draw.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Nexus One logo geometry, built on the Danaco Nexus family rules (LOGO_CONCEPTS.md, ch. 4):
 * superellipse tile, 135° gradient, one round-ended stroke and a concentric dot. Laguna gradient
 * and the "Satelita" figure (ADR-0042). Writes every SVG in src/logo (`pnpm -C packages/nexus-one-design-system-brand draw`).
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import wordmarkCurves from './logo/wordmark-curves.json' with { type: 'json' };

export const TILE = 84;
export const TILE_EXPONENT = 4.6;
export const STROKE = 12;
export const ARC_RADIUS = 19;
export const DOT_RADIUS = 6.5;

/** Danaco Nexus tokens (design-tokens/colors.json of the parent brand). */
export const BRAND = {
  aurora: [
    [0, '#FF8A5B'],
    [0.38, '#F2528F'],
    [0.72, '#7B5CFF'],
    [1, '#3BA7FF'],
  ] as const,
  /** Nexus One gradient (ADR-0042): sea teal to violet; shares only the cool end with Aurora. */
  laguna: [
    [0, '#14D2B8'],
    [0.4, '#1FA8F0'],
    [0.75, '#5B6CFF'],
    [1, '#8B4DFF'],
  ] as const,
  ink: '#1D1B22',
  white: '#FFFFFF',
  neutral50: '#F9FAFE',
  neutral400: '#9A9EA9',
  neutral500: '#787B87',
};

export const DIRECTIONS = [
  '1-single-arch',
  '2-open-orbit',
  '3-gate',
  '4-ring',
  '5-satellite',
] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const SELECTED: Direction = '5-satellite';

/** Formats a coordinate with at most two decimals and no trailing zeros. */
export function num(value: number): string {
  const text = value.toFixed(2).replace(/\.?0+$/, '');
  return text === '-0' ? '0' : text;
}

export function superellipse(cx: number, cy: number, r: number, n = TILE_EXPONENT, steps = 192) {
  const points: string[] = [];
  for (let i = 0; i < steps; i += 1) {
    const t = (2 * Math.PI * i) / steps;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const x = cx + r * Math.sign(c) * Math.abs(c) ** (2 / n);
    const y = cy + r * Math.sign(s) * Math.abs(s) ** (2 / n);
    points.push(`${num(x)} ${num(y)}`);
  }
  return `M${points.join('L')}Z`;
}

export function circle(cx: number, cy: number, r: number): string {
  return `M${num(cx - r)} ${num(cy)}A${num(r)} ${num(r)} 0 1 0 ${num(cx + r)} ${num(cy)}A${num(r)} ${num(r)} 0 1 0 ${num(cx - r)} ${num(cy)}Z`;
}

/**
 * Filled outline of a stroked circular arc with round ends, drawn clockwise from `from` to `to`
 * (degrees, 0 = east, SVG y axis pointing down). Outlines rather than strokes let the
 * monochrome tile cut the figure out with the even-odd rule.
 */
export function arcOutline(
  cx: number,
  cy: number,
  radius: number,
  width: number,
  from: number,
  to: number,
): string {
  const outer = radius + width / 2;
  const inner = radius - width / 2;
  const cap = width / 2;
  const at = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${num(cx + r * Math.cos(a))} ${num(cy + r * Math.sin(a))}`;
  };
  const large = to - from > 180 ? 1 : 0;
  return (
    `M${at(outer, from)}A${num(outer)} ${num(outer)} 0 ${large} 1 ${at(outer, to)}` +
    `A${num(cap)} ${num(cap)} 0 0 1 ${at(inner, to)}` +
    `A${num(inner)} ${num(inner)} 0 ${large} 0 ${at(inner, from)}` +
    `A${num(cap)} ${num(cap)} 0 0 1 ${at(outer, from)}Z`
  );
}

/** Figure of each direction on the 84-unit tile grid, as an even-odd path. */
export function figure(direction: Direction): string {
  // Arc centre one unit above the tile centre, as in the parent mark: the vault carries the mass.
  const cx = TILE / 2;
  const cy = TILE / 2 - 1;
  const o = ARC_RADIUS + STROKE / 2;
  const i = ARC_RADIUS - STROKE / 2;
  const h = STROKE / 2;
  const foot = cy + 22;
  const dot = circle(cx, cy, DOT_RADIUS);
  switch (direction) {
    case '1-single-arch':
      // The parent arch with one leg: the left end stops at the arc's springing line.
      return (
        `M${num(cx - o)} ${num(cy)}A${o} ${o} 0 0 1 ${num(cx + o)} ${num(cy)}V${num(foot)}` +
        `A${h} ${h} 0 0 1 ${num(cx + i)} ${num(foot)}V${num(cy)}A${i} ${i} 0 0 0 ${num(cx - i)} ${num(cy)}` +
        `A${h} ${h} 0 0 1 ${num(cx - o)} ${num(cy)}Z${dot}`
      );
    case '2-open-orbit': {
      // The clear gap between the two round ends equals the dot radius (parent spacing rule).
      const half = (Math.asin((DOT_RADIUS + STROKE) / 2 / ARC_RADIUS) * 180) / Math.PI;
      const centreY = TILE / 2;
      return (
        arcOutline(cx, centreY, ARC_RADIUS, STROKE, -45 + half, 315 - half) +
        circle(cx, centreY, DOT_RADIUS)
      );
    }
    case '3-gate':
      return (
        `M${num(cx - o)} ${num(cy)}A${o} ${o} 0 0 1 ${num(cx + o)} ${num(cy)}V${num(foot)}` +
        `A${h} ${h} 0 0 1 ${num(cx + ARC_RADIUS)} ${num(foot + h)}H${num(cx - ARC_RADIUS)}` +
        `A${h} ${h} 0 0 1 ${num(cx - o)} ${num(foot)}Z` +
        `M${num(cx - i)} ${num(cy)}A${i} ${i} 0 0 1 ${num(cx + i)} ${num(cy)}V${num(foot - h)}H${num(cx - i)}Z${dot}`
      );
    case '4-ring':
      return circle(cx, TILE / 2, o) + circle(cx, TILE / 2, i) + circle(cx, TILE / 2, DOT_RADIUS);
    case '5-satellite': {
      // An "o" as an orbit around the AI dot; it opens at the upper right, where one satellite
      // of the stroke's width travels on the orbit ("one").
      const centreY = TILE / 2;
      const at = (-50 * Math.PI) / 180;
      return (
        arcOutline(cx, centreY, ARC_RADIUS, STROKE, -2, 262) +
        circle(cx, centreY, DOT_RADIUS) +
        circle(cx + ARC_RADIUS * Math.cos(at), centreY + ARC_RADIUS * Math.sin(at), STROKE / 2)
      );
    }
  }
}

export type Variant = 'aurora' | 'mono-white' | 'mono-dark' | 'mono-current';

function svgDocument(width: number, height: number, body: string, label = 'Nexus One'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(width)} ${num(height)}" role="img" aria-label="${label}"><title>${label}</title>${body}</svg>\n`;
}

/** Tile and figure on the 84 grid, without the <svg> wrapper. */
export function tileBody(direction: Direction, variant: Variant, glow: boolean, id = 'nx'): string {
  const tile = superellipse(TILE / 2, TILE / 2, TILE / 2);
  if (variant !== 'aurora') {
    const colour = {
      'mono-white': BRAND.white,
      'mono-dark': BRAND.ink,
      'mono-current': 'currentColor',
    }[variant];
    return `<path fill="${colour}" fill-rule="evenodd" d="${tile}${figure(direction)}"/>`;
  }
  const stops = BRAND.laguna.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  const glowDefs = glow
    ? `<radialGradient id="${id}-glow" cx="0.25" cy="0.12" r="0.75"><stop offset="0" stop-color="${BRAND.white}" stop-opacity="0.3"/><stop offset="1" stop-color="${BRAND.white}" stop-opacity="0"/></radialGradient>`
    : '';
  return (
    `<defs><linearGradient id="${id}-aurora" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient>${glowDefs}</defs>` +
    `<path fill="url(#${id}-aurora)" d="${tile}"/>` +
    (glow ? `<path fill="url(#${id}-glow)" d="${tile}"/>` : '') +
    `<path fill="${BRAND.white}" fill-rule="evenodd" d="${figure(direction)}"/>`
  );
}

/** App icon on a 512 canvas (tile edge to edge, as the platform generators expect). */
export function icon(direction: Direction, variant: Variant, glow = variant === 'aurora'): string {
  const scale = 512 / TILE;
  return svgDocument(
    512,
    512,
    `<g transform="scale(${scale})">${tileBody(direction, variant, glow)}</g>`,
  );
}

/** The figure alone in currentColor, for monochrome system slots (tray, private window). */
export function glyph(direction: Direction): string {
  const scale = 512 / TILE;
  return svgDocument(
    512,
    512,
    `<g transform="scale(${scale})"><path fill="currentColor" fill-rule="evenodd" d="${figure(direction)}"/></g>`,
  );
}

const WORDMARK_SCALE = 0.072;
const GAP = 22;

/**
 * Horizontal lockup per parent chapter 5.2: tile 84, gap 22, text at 72 units with the
 * baseline at y = 60 so the x-height is centred on the tile.
 */
export function lockup(direction: Direction, theme: 'light' | 'dark'): string {
  const [x0, , x1] = wordmarkCurves.bbox as [number, number, number, number];
  const textWidth = (x1 - x0) * WORDMARK_SCALE;
  const colours =
    theme === 'light'
      ? { umbrella: BRAND.neutral500, product: BRAND.ink }
      : { umbrella: BRAND.neutral400, product: BRAND.neutral50 };
  const tx = TILE + GAP - x0 * WORDMARK_SCALE;
  const ty = 60 - wordmarkCurves.baseline * WORDMARK_SCALE;
  const text =
    `<g transform="translate(${num(tx)} ${num(ty)}) scale(${WORDMARK_SCALE})">` +
    `<path fill="${colours.umbrella}" d="${wordmarkCurves.umbrella}"/>` +
    `<path fill="${colours.product}" d="${wordmarkCurves.product}"/></g>`;
  return svgDocument(
    TILE + GAP + textWidth,
    TILE,
    tileBody(direction, 'aurora', true, `nx-${theme}`) + text,
  );
}

/** Every logo source file, keyed by its path relative to src/logo. */
export function logoSources(selected: Direction = SELECTED): Record<string, string> {
  const files: Record<string, string> = {
    'app-icon.svg': icon(selected, 'aurora'),
    'favicon.svg': icon(selected, 'aurora', false),
    'symbol.svg': glyph(selected),
    'lockup.svg': lockup(selected, 'light'),
    'lockup-dark.svg': lockup(selected, 'dark'),
  };
  for (const direction of DIRECTIONS) {
    files[`directions/${direction}-light.svg`] = icon(direction, 'aurora');
    files[`directions/${direction}-dark.svg`] = icon(direction, 'mono-white');
    files[`directions/${direction}-mono.svg`] = icon(direction, 'mono-dark');
  }
  return files;
}

/** Rewrites the logo sources in `logoDir`, removing direction files no longer produced. */
export function writeLogoSources(logoDir: string, selected: Direction = SELECTED): string[] {
  const files = logoSources(selected);
  mkdirSync(join(logoDir, 'directions'), { recursive: true });
  for (const stale of readdirSync(join(logoDir, 'directions'))) {
    if (stale.endsWith('.svg') && !(`directions/${stale}` in files)) {
      rmSync(join(logoDir, 'directions', stale));
    }
  }
  for (const [path, svg] of Object.entries(files)) {
    mkdirSync(dirname(join(logoDir, path)), { recursive: true });
    writeFileSync(join(logoDir, path), svg);
  }
  return Object.keys(files);
}

/** Converts an absolute SVG path (M, L, H, V, A, Z) on the 84 grid to Chromium .icon commands. */
export function iconCommands(path: string, size = 24): string[] {
  const scale = size / TILE;
  const v = (n: number) => num(n * scale);
  const tokens = path.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const out: string[] = [];
  let x = 0;
  let y = 0;
  let index = 0;
  const next = () => Number(tokens[index++]);
  while (index < tokens.length) {
    const command = tokens[index++];
    switch (command) {
      case 'M':
        x = next();
        y = next();
        out.push(`MOVE_TO, ${v(x)}, ${v(y)},`);
        break;
      case 'L':
        x = next();
        y = next();
        out.push(`LINE_TO, ${v(x)}, ${v(y)},`);
        break;
      case 'H':
        x = next();
        out.push(`LINE_TO, ${v(x)}, ${v(y)},`);
        break;
      case 'V':
        y = next();
        out.push(`LINE_TO, ${v(x)}, ${v(y)},`);
        break;
      case 'A': {
        const [rx, ry, angle, large, sweep] = [next(), next(), next(), next(), next()];
        x = next();
        y = next();
        out.push(
          `ARC_TO, ${v(rx)}, ${v(ry)}, ${num(angle)}, ${large}, ${sweep}, ${v(x)}, ${v(y)},`,
        );
        break;
      }
      case 'Z':
        out.push('CLOSE,');
        break;
      default:
        throw new Error(`unsupported path command ${command}`);
    }
  }
  return out;
}

/**
 * Chromium vector icons of the product (components/vector_icons/<branding>/product*.icon). Vector
 * icons have no gradients: the coloured variant fills the tile with the Laguna midpoint. Paths use
 * the even-odd rule by default, which cuts the figure's counters.
 */
export function vectorIcon(direction: Direction, coloured: boolean): string {
  const header = [
    '// Generated by @nexus/brand (packages/nexus-one-design-system-brand/src/draw.ts); do not edit.',
    '',
    'CANVAS_DIMENSIONS, 24,',
  ];
  const figurePath = iconCommands(figure(direction));
  if (!coloured) {
    return [...header, ...figurePath, ''].join('\n');
  }
  return [
    ...header,
    'PATH_COLOR_ARGB, 0xFF, 0x3D, 0x8A, 0xF7,',
    ...iconCommands(superellipse(TILE / 2, TILE / 2, TILE / 2, TILE_EXPONENT, 48)),
    'NEW_PATH,',
    'PATH_COLOR_ARGB, 0xFF, 0xFF, 0xFF, 0xFF,',
    ...figurePath,
    '',
  ].join('\n');
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
