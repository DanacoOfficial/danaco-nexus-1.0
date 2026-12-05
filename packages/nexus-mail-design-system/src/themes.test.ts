// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/themes.test.ts
// Responsibility:   Implements themes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast.js';
import { CONTRAST_REQUIREMENTS, resolveTheme, THEME_NAMES } from './themes.js';

describe.each(THEME_NAMES)('theme %s', (name) => {
  const tokens = resolveTheme(name);
  const color = (path: string): string => {
    const value = tokens.get(path)?.value;
    if (typeof value !== 'string') throw new Error(`Token ${path} is not a colour`);
    return value;
  };

  it.each(CONTRAST_REQUIREMENTS)('$foreground on $background meets $minimum:1', (requirement) => {
    const ratio = contrastRatio(color(requirement.foreground), color(requirement.background));
    expect(ratio, `${name}: ${requirement.foreground} on ${requirement.background}`).toBeGreaterThanOrEqual(
      requirement.minimum,
    );
  });

  it('defines the same semantic tokens as the light theme', () => {
    const semantic = (theme: typeof tokens) =>
      [...theme.keys()].filter((path) => path.startsWith('theme.')).sort();
    expect(semantic(tokens)).toEqual(semantic(resolveTheme('light')));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
