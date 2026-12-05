// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/test/draw.test.ts
// Responsibility:   Implements draw.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import {
  BRAND,
  DIRECTIONS,
  SELECTED,
  arcOutline,
  circle,
  figure,
  glyph,
  icon,
  iconCommands,
  lockup,
  logoSources,
  num,
  superellipse,
  vectorIcon,
  writeLogoSources,
} from '../src/draw';

describe('Danaco Nexus geometry', () => {
  it('formats coordinates compactly', () => {
    expect(num(1.005)).toBe('1');
    expect(num(2.5)).toBe('2.5');
    expect(num(-0.001)).toBe('0');
  });

  it('draws the superellipse tile edge to edge', () => {
    const d = superellipse(42, 42, 42);
    expect(d.startsWith('M84 42L')).toBe(true);
    expect(d).toContain('L42 84L');
    expect(d.split('L')).toHaveLength(192);
  });

  it('draws circles and round-ended arcs', () => {
    expect(circle(10, 10, 5)).toBe('M5 10A5 5 0 1 0 15 10A5 5 0 1 0 5 10Z');
    expect(arcOutline(0, 0, 10, 4, 0, 270)).toBe(
      'M12 0A12 12 0 1 1 0 -12A2 2 0 0 1 0 -8A8 8 0 1 0 8 0A2 2 0 0 1 12 0Z',
    );
    expect(arcOutline(0, 0, 10, 4, 0, 90)).toContain('A12 12 0 0 1');
  });

  it('keeps the dot concentric with the arc in every arched direction', () => {
    for (const direction of ['1-single-arch', '3-gate'] as const) {
      expect(figure(direction)).toContain('M35.5 41A6.5 6.5 0 1 0 48.5 41');
    }
    expect(figure('2-open-orbit')).toContain('M35.5 42A6.5');
    expect(figure('4-ring')).toContain('M17 42A25 25');
    expect(figure('5-satellite')).toContain('M35.5 42A6.5');
  });

  it('opens the Satelita orbit for one satellite of the stroke width', () => {
    expect(SELECTED).toBe('5-satellite');
    // Orbit from -2° to 262° (large arc), then the AI dot and the satellite at -50° on the orbit.
    expect(figure('5-satellite')).toMatch(/^M66\.98 41\.13A25 25 0 1 1 /);
    expect(figure('5-satellite')).toContain('M48.21 27.45A6 6 0 1 0 60.21 27.45');
  });

  it('keeps the parent arch outline for the selected gate', () => {
    expect(figure('3-gate')).toMatch(
      /^M17 41A25 25 0 0 1 67 41V63A6 6 0 0 1 61 69H23A6 6 0 0 1 17 63Z/,
    );
  });
});

describe('logo sources', () => {
  it('uses the exact Laguna gradient and a glow only when asked', () => {
    const aurora = icon(SELECTED, 'aurora');
    expect(aurora).toContain('x1="0" y1="0" x2="1" y2="1"');
    for (const [offset, colour] of BRAND.laguna)
      expect(aurora).toContain(`offset="${offset}" stop-color="${colour}"`);
    expect(aurora).toContain('radialGradient');
    expect(icon(SELECTED, 'aurora', false)).not.toContain('radialGradient');
  });

  it('cuts the figure out of solid monochrome tiles', () => {
    expect(icon(SELECTED, 'mono-white')).toContain(`fill="${BRAND.white}" fill-rule="evenodd"`);
    expect(icon(SELECTED, 'mono-dark')).toContain(`fill="${BRAND.ink}" fill-rule="evenodd"`);
    expect(icon(SELECTED, 'mono-current')).toContain('fill="currentColor" fill-rule="evenodd"');
    expect(glyph(SELECTED)).not.toContain('superellipse');
  });

  it('sets the wordmark in the parent colours per theme', () => {
    const light = lockup(SELECTED, 'light');
    const dark = lockup(SELECTED, 'dark');
    expect(light).toContain(`fill="${BRAND.neutral500}"`);
    expect(light).toContain(`fill="${BRAND.ink}"`);
    expect(dark).toContain(`fill="${BRAND.neutral400}"`);
    expect(dark).toContain(`fill="${BRAND.neutral50}"`);
    expect(light).toMatch(/viewBox="0 0 [\d.]+ 84"/);
  });

  it('writes every source and removes stale direction files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nx-logo-'));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(join(dir, 'directions'));
    writeFileSync(join(dir, 'directions', 'old-light.svg'), '');
    const written = writeLogoSources(dir);
    expect(written).toEqual(Object.keys(logoSources()));
    expect(readdirSync(join(dir, 'directions'))).toHaveLength(DIRECTIONS.length * 3);
  });
});

describe('Chromium vector icons', () => {
  it('converts every absolute path command to the 24-unit canvas', () => {
    expect(iconCommands('M0 0L84 0H42V84A42 42 0 1 0 0 42Z')).toEqual([
      'MOVE_TO, 0, 0,',
      'LINE_TO, 24, 0,',
      'LINE_TO, 12, 0,',
      'LINE_TO, 12, 24,',
      'ARC_TO, 12, 12, 0, 1, 0, 0, 12,',
      'CLOSE,',
    ]);
    expect(() => iconCommands('M0 0Q1 1 2 2')).toThrow('unsupported path command Q');
  });

  it('draws the monochrome figure and the coloured tile with a white figure', () => {
    const mono = vectorIcon(SELECTED, false);
    expect(mono).toContain('CANVAS_DIMENSIONS, 24,');
    expect(mono).not.toContain('PATH_COLOR_ARGB');
    const coloured = vectorIcon(SELECTED, true);
    expect(coloured.match(/PATH_COLOR_ARGB/g)).toHaveLength(2);
    expect(coloured).toContain('NEW_PATH,');
    expect(coloured).toContain('ARC_TO, 7.14, 7.14, 0, 1, 1,');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
