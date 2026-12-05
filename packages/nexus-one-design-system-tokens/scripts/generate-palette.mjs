// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-tokens/scripts/generate-palette.mjs
// Responsibility:   Implements generate-palette.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Generates tokens/primitives/palette.json from OKLCH ramps so every hue family has the
// same perceived lightness at the same step; semantic themes then pick steps by lightness,
// which keeps contrast predictable across hues.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { clampChroma, formatHex } from 'culori';

const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const lightness = [0.975, 0.943, 0.885, 0.81, 0.72, 0.63, 0.545, 0.465, 0.385, 0.305, 0.22];

// Peak chroma per family; hue in OKLCH degrees.
const families = {
  violet: { hue: 283, chroma: 0.235 },
  neutral: { hue: 275, chroma: 0.014 },
  red: { hue: 25, chroma: 0.205 },
  amber: { hue: 68, chroma: 0.17 },
  green: { hue: 152, chroma: 0.16 },
  blue: { hue: 255, chroma: 0.185 },
  teal: { hue: 195, chroma: 0.13 },
  // Desaturated navy used as the neutral ramp of the Midnight theme.
  midnight: { hue: 262, chroma: 0.07 },
};

// Chroma tapers towards very light and very dark steps where sRGB cannot hold it.
const taper = (l) => Math.max(0.18, 1 - Math.abs(l - 0.58) * 1.55);

const palette = {};
for (const [name, { hue, chroma }] of Object.entries(families)) {
  palette[name] = {};
  steps.forEach((step, i) => {
    const l = lightness[i];
    const inGamut = clampChroma({ mode: 'oklch', l, c: chroma * taper(l), h: hue }, 'oklch');
    palette[name][step] = { $type: 'color', $value: formatHex(inGamut) };
  });
}
palette.white = { $type: 'color', $value: '#ffffff' };
palette.black = { $type: 'color', $value: '#000000' };

const target = fileURLToPath(new URL('../tokens/primitives/palette.json', import.meta.url));
writeFileSync(target, `${JSON.stringify({ palette }, null, 2)}\n`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
