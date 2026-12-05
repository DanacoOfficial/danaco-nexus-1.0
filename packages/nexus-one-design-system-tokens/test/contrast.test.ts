// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-tokens/test/contrast.test.ts
// Responsibility:   Implements contrast.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  composite,
  contrastRatio,
  evaluateTheme,
  parseHex,
  relativeLuminance,
  requiredPairs,
} from '../src/contrast';

const built = JSON.parse(
  readFileSync(new URL('../dist/chromium/nexus_design_tokens.json', import.meta.url), 'utf8'),
) as Record<string, Record<string, string>>;

describe('WCAG 2.2 AA contrast of every theme', () => {
  it('builds all four themes', () => {
    expect(Object.keys(built).sort()).toEqual(['amoled', 'dark', 'light', 'midnight']);
  });

  for (const theme of ['light', 'dark', 'amoled', 'midnight']) {
    it(`${theme}: every required pair meets its minimum`, () => {
      const failures = evaluateTheme(theme, built[theme]!).filter((r) => !r.passes);
      expect(
        failures.map((f) => `${f.foreground} on ${f.background}: ${f.ratio.toFixed(2)}`),
      ).toEqual([]);
    });
  }

  it('covers text, component boundary and status pairs', () => {
    expect(requiredPairs.filter((p) => p.minimum === 4.5).length).toBeGreaterThan(30);
    expect(requiredPairs.filter((p) => p.minimum === 3).length).toBe(9);
  });
});

describe('contrast utilities', () => {
  it('parses 6 and 8 digit hex colors', () => {
    expect(parseHex('#ff8000')).toEqual({ r: 255, g: 128, b: 0, a: 1 });
    expect(parseHex('#00000080').a).toBeCloseTo(0.502, 3);
  });

  it('rejects unsupported formats', () => {
    expect(() => parseHex('rgb(0,0,0)')).toThrow('Unsupported color format');
  });

  it('computes the reference ratios from the WCAG specification', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  it('composites translucent foregrounds over the background', () => {
    const half = composite(parseHex('#00000080'), parseHex('#ffffff'));
    expect(half).toEqual({ r: 127, g: 127, b: 127, a: 1 });
    expect(relativeLuminance(half)).toBeCloseTo(0.212, 3);
  });

  it('requires an opaque background', () => {
    expect(() => contrastRatio('#000000', '#ffffff80')).toThrow('Background must be opaque');
  });

  it('reports a missing token', () => {
    expect(() => evaluateTheme('broken', { 'color.fg.default': '#000000' })).toThrow(
      'Theme broken is missing color.bg.canvas',
    );
    expect(() => evaluateTheme('broken', { 'color.bg.canvas': '#000000' })).toThrow(
      'Theme broken is missing color.fg.default',
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
