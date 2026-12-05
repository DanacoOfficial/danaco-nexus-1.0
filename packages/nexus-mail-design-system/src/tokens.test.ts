// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/tokens.test.ts
// Responsibility:   Implements tokens.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { contrastRatio, relativeLuminance } from './contrast.js';
import { flattenTokens, resolveTokens, type TokenTree } from './tokens.js';

describe('flattenTokens', () => {
  it('inherits group types and skips metadata', () => {
    const tree: TokenTree = {
      $description: 'root',
      color: { $type: 'color', red: { $value: '#FF0000' }, size: { $type: 'dimension', $value: '4px' } },
      plain: { $value: 1 },
    };
    const tokens = flattenTokens(tree);
    expect(tokens.get('color.red')).toEqual({ $value: '#FF0000', $type: 'color' });
    expect(tokens.get('color.size')).toEqual({ $value: '4px', $type: 'dimension' });
    expect(tokens.get('plain')).toEqual({ $value: 1 });
    expect(tokens.has('$description')).toBe(false);
  });
});

describe('resolveTokens', () => {
  it('follows alias chains across trees and keeps the target type', () => {
    const base: TokenTree = { color: { $type: 'color', blue: { $value: '#0000FF' } } };
    const theme: TokenTree = { accent: { $value: '{link}' }, link: { $value: '{color.blue}' } };
    const tokens = resolveTokens(base, theme);
    expect(tokens.get('accent')).toEqual({ path: 'accent', type: 'color', value: '#0000FF' });
  });

  it('lets an alias declare its own type', () => {
    const tokens = resolveTokens({ base: { $value: '4' }, gap: { $type: 'number', $value: '{base}' } });
    expect(tokens.get('gap')).toEqual({ path: 'gap', type: 'number', value: '4' });
  });

  it('rejects unknown and circular aliases', () => {
    expect(() => resolveTokens({ a: { $value: '{missing}' } })).toThrow(
      'Unknown token "missing" referenced by a',
    );
    expect(() => resolveTokens({ a: { $value: '{b}' }, b: { $value: '{a}' } })).toThrow(
      'Circular token alias',
    );
  });
});

describe('contrast', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBe(1);
    expect(relativeLuminance('#808080')).toBeCloseTo(0.21586, 5);
  });

  it('rejects non-hex colours', () => {
    expect(() => relativeLuminance('red')).toThrow(TypeError);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
