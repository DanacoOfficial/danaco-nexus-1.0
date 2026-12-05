// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/src/compose.ts
// Responsibility:   Implements compose.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** SVG composition helpers: every derived asset is built from the logo sources, never drawn by hand. */
import { BRAND, superellipse } from './draw.ts';

export interface SvgSource {
  svg: string;
  width: number;
  height: number;
}

export function parseSvg(svg: string): SvgSource {
  const viewBox = /viewBox="([\d.\s-]+)"/.exec(svg);
  if (!viewBox) throw new Error('SVG source needs a viewBox');
  const [, , width, height] = viewBox[1]!.trim().split(/\s+/).map(Number) as [
    number,
    number,
    number,
    number,
  ];
  return { svg, width, height };
}

/** Inner markup with ids prefixed, so several sources can be embedded in one document. */
export function embed(source: SvgSource, prefix: string): string {
  const inner = source.svg
    .trim()
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>$/, '');
  return inner
    .replace(/id="([^"]+)"/g, `id="${prefix}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`);
}

/** Places a source scaled to `width` at (x, y). */
export function place(
  source: SvgSource,
  prefix: string,
  x: number,
  y: number,
  width: number,
): string {
  const scale = width / source.width;
  return `<g transform="translate(${x} ${y}) scale(${scale})">${embed(source, prefix)}</g>`;
}

export function document(width: number, height: number, body: string, background?: string): string {
  const fill = background ? `<rect width="${width}" height="${height}" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${fill}${body}</svg>\n`;
}

/**
 * macOS app icon on Apple's 1024 grid: 824x824 body centred with a 100px margin and the
 * standard soft drop shadow, so the icon sits correctly next to system icons in the Dock.
 */
export function macIcon(icon: SvgSource): string {
  const shadow =
    '<defs><filter id="mac-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity="0.3"/></filter></defs>';
  return document(
    1024,
    1024,
    `${shadow}<g filter="url(#mac-shadow)">${place(icon, 'mac', 100, 100, 824)}</g>`,
  );
}

/** Document-type icon (associated files): a page with the app icon as a badge. */
export function fileIcon(icon: SvgSource, label: string): string {
  const page =
    '<path d="M96 24h224l96 96v352a16 16 0 0 1-16 16H96a16 16 0 0 1-16-16V40a16 16 0 0 1 16-16z" fill="#ffffff" stroke="#c9cad3" stroke-width="8"/><path d="M320 24v80a16 16 0 0 0 16 16h80" fill="#ebecf0" stroke="#c9cad3" stroke-width="8"/>';
  const text = `<text x="248" y="224" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="72" fill="#575960">${label}</text>`;
  return document(512, 512, `${page}${label ? text : ''}${place(icon, 'badge', 216, 248, 240)}`);
}

/** Private-browsing variant: the white glyph on the Danaco Nexus ink tile (same superellipse). */
export function privateIcon(symbol: SvgSource): string {
  const tile = `<path fill="${BRAND.ink}" d="${superellipse(256, 256, 256)}"/>`;
  return document(512, 512, `${tile}<g color="${BRAND.white}">${embed(symbol, 'private')}</g>`);
}

/** Centred lockup on a canvas (splash screens, banners, store posters). */
export function centred(
  lockup: SvgSource,
  width: number,
  height: number,
  background: string,
  lockupWidth: number,
): string {
  const scaledHeight = (lockup.height * lockupWidth) / lockup.width;
  return document(
    width,
    height,
    place(lockup, 'lockup', (width - lockupWidth) / 2, (height - scaledHeight) / 2, lockupWidth),
    background,
  );
}

/** Icon centred on a canvas with a fraction of the shorter side (store tiles). */
export function tile(
  icon: SvgSource,
  width: number,
  height: number,
  fraction: number,
  background?: string,
): string {
  const size = Math.min(width, height) * fraction;
  return document(
    width,
    height,
    place(icon, 'tile', (width - size) / 2, (height - size) / 2, size),
    background,
  );
}

/**
 * Logo direction mockup: the icon at 128/64/32/16px on light and dark bands, the monochrome
 * mark, and the icon in a browser tab strip — the contexts used to compare the directions.
 */
export function mockup(name: string, light: SvgSource, dark: SvgSource, mono: SvgSource): string {
  const sizes = [128, 64, 32, 16];
  const row = (source: SvgSource, prefix: string, y: number) => {
    let x = 48;
    return sizes
      .map((size) => {
        const g = place(source, `${prefix}${size}`, x, y + (128 - size) / 2, size);
        x += size + 40;
        return g;
      })
      .join('');
  };
  const tab = (y: number, bg: string, fg: string, source: SvgSource, prefix: string) =>
    `<rect x="520" y="${y}" width="340" height="44" rx="10" fill="${bg}"/>${place(source, prefix, 534, y + 12, 20)}<text x="566" y="${y + 28}" font-family="sans-serif" font-size="16" fill="${fg}">Nexus One — ${name}</text>`;
  const body = [
    '<rect width="900" height="300" fill="#f5f6fb"/>',
    '<rect y="300" width="900" height="300" fill="#1a1a1e"/>',
    row(light, 'l', 56),
    row(dark, 'd', 356),
    place(mono, 'm', 520, 110, 96),
    `<g transform="translate(640 110)"><rect width="96" height="96" fill="#1a1a1e" rx="12"/>${place(mono, 'mi', 0, 0, 96).replaceAll(BRAND.ink, BRAND.white)}</g>`,
    tab(230, '#ffffff', '#1a1a1e', light, 'tl'),
    tab(530, '#2e2f33', '#f5f6fb', dark, 'td'),
  ].join('');
  return document(900, 600, body);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
