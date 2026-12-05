// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/scripts/brand-assets.mjs
// Responsibility:   Implements brand-assets.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Locates the assets of the active brand direction (@nexus-mail/brand): the set kept in git (`zasoby/<direction>/`),
// and only when it is missing the one the generator builds into `dist/<direction>/`.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const brand = resolve(here, '../../../packages/nexus-mail-brand');

export function brandDist() {
  const direction = readFileSync(join(brand, 'directions/active.txt'), 'utf8').trim();
  const definition = JSON.parse(readFileSync(join(brand, 'directions', `${direction}.json`), 'utf8'));
  // Only a direction approved by the owner may be built into the app (see packages/nexus-mail-brand/scripts/mark.py).
  if (definition.status !== 'zatwierdzony')
    throw new Error(
      `The brand direction "${direction}" has the status "${definition.status ?? 'none'}" and cannot be used in the app; set the approved direction in packages/nexus-mail-brand/directions/active.txt.`,
    );
  const kept = join(brand, 'zasoby', direction);
  if (existsSync(join(kept, 'index.json'))) return { direction, dist: kept };
  const dist = join(brand, 'dist', direction);
  if (!existsSync(join(dist, 'index.json'))) {
    const generated = spawnSync('python3', [join(brand, 'scripts/build-assets.py')], { stdio: 'inherit' });
    if (generated.status !== 0)
      throw new Error('The brand generator failed (it needs python3 and rsvg-convert).');
  }
  return { direction, dist };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
