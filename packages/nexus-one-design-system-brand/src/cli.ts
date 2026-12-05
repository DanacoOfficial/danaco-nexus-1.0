// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/src/cli.ts
// Responsibility:   Implements cli.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeLogoSources } from './draw.ts';
import { generateAssets, installChromiumOverrides, loadSources } from './generate.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
// Sources are drawn from geometry first, so the SVG files can never drift from the rules in draw.ts.
console.log(`brand: ${writeLogoSources(`${root}src/logo`).length} logo sources drawn`);
const assets = `${root}assets`;
const { files } = generateAssets(loadSources(`${root}src/logo`), assets);
console.log(`brand: ${files.length} assets written to ${assets}`);

// When the browser overlay repository sits next to this one (workspace layout), refresh its overrides.
const overrides =
  process.env.DANACO_NEXUS_1_BROWSER_OVERRIDES ??
  fileURLToPath(new URL('../../../apps/nexus-one-browser/overrides', import.meta.url));
if (existsSync(overrides)) {
  console.log(
    `brand: ${installChromiumOverrides(assets, overrides, files)} Chromium overrides installed in ${overrides}`,
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
