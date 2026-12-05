// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/scripts/sync-icons.mjs
// Responsibility:   Implements sync-icons.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Copies the desktop assets of the active brand direction into the Tauri project: the whole set `desktop/` (ICO, ICNS,
// PNG of the packages and the tiles of Windows) to `src-tauri/icons`, and the mark of the `Logo` component to
// `src/brand`. The files come from @nexus-mail/brand (directions/active.txt), are never edited by hand and are not
// kept in git.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brandDist } from './brand-assets.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { direction, dist } = brandDist();

const icons = join(root, 'src-tauri/icons');
rmSync(icons, { recursive: true, force: true });
mkdirSync(icons, { recursive: true });
cpSync(join(dist, 'desktop'), icons, { recursive: true });

const mark = join(root, 'src/brand');
rmSync(mark, { recursive: true, force: true });
mkdirSync(mark, { recursive: true });
cpSync(join(dist, 'svg/logo-mark.json'), join(mark, 'logo-mark.json'));

console.log(`Icons and mark of the direction "${direction}" copied to src-tauri/icons and src/brand.`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
