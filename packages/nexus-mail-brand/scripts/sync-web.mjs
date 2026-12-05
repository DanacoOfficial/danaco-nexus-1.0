// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-brand/scripts/sync-web.mjs
// Responsibility:   Implements sync-web.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Copies the web assets of the active brand direction (directions/active.txt) into one web application:
// favicon, dark favicon, pinned-tab icon and Apple icon to `public/icons/`, the mark of the `Logo` component, the image
// for link previews (Open Graph) and the signature images of e-mail to `public/brand/`.
// The files are taken from the set kept in git (`assets/<direction>/`); only when it is missing are they generated
// into `dist/<direction>/`. They are copied, never edited by hand, and the copies are not kept in git.
//
// Usage: node sync-web.mjs <application directory>
//
// Only an approved ("zatwierdzony") direction is accepted, like the desktop and mobile applications do (see mark.py).
// When the generator cannot run on this machine (no python3 or rsvg-convert) and there is no set in git, the script
// says so and leaves the application without a mark.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICONS = ['favicon.svg', 'favicon-dark.svg', 'favicon.ico', 'apple-touch-icon.png', 'safari-pinned-tab.svg'];
// Icons of the web app manifest (the webmail is installable); an application without a manifest ignores them.
const MANIFEST_ICONS = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const EMAIL_IMAGES = ['signature-mark@1x.png', 'signature-mark@2x.png', 'signature-mark@3x.png'];

const brand = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(join(target, 'package.json'))) {
  console.error('Usage: node sync-web.mjs <application directory with a package.json>');
  process.exit(1);
}

const direction = readFileSync(join(brand, 'directions/active.txt'), 'utf8').trim();
const definition = JSON.parse(readFileSync(join(brand, 'directions', `${direction}.json`), 'utf8'));
if (definition.status !== 'zatwierdzony') {
  console.error(
    `The brand direction "${direction}" has the status "${definition.status ?? 'none'}" and cannot be used in an application; set the approved direction in packages/nexus-mail-brand/directions/active.txt.`,
  );
  process.exit(1);
}

let dist = join(brand, 'assets', direction);
if (!existsSync(join(dist, 'index.json'))) {
  dist = join(brand, 'dist', direction);
  if (!existsSync(join(dist, 'index.json'))) {
    const generated = spawnSync('python3', [join(brand, 'scripts/build-assets.py')], { stdio: 'inherit' });
    if (generated.status !== 0) {
      console.warn(
        `Brand assets were not generated (the generator needs python3 and rsvg-convert); ${target} stays without a mark.`,
      );
      process.exit(0);
    }
  }
}

const copy = (from, folder, name) => {
  mkdirSync(join(target, 'public', folder), { recursive: true });
  copyFileSync(join(dist, from), join(target, 'public', folder, name));
};
for (const file of ICONS) copy(join('web', file), 'icons', file);
for (const file of MANIFEST_ICONS) if (existsSync(join(dist, 'web', file))) copy(join('web', file), 'icons', file);
copy(join('svg', 'logo-mark.json'), 'brand', 'logo-mark.json');
copy(join('web', 'og-image.png'), 'brand', 'og-image.png');
for (const file of EMAIL_IMAGES) copy(join('email', file), join('brand', 'email'), file);
console.log(
  `${direction}: ${ICONS.length + MANIFEST_ICONS.length + EMAIL_IMAGES.length + 2} files copied to ${join(target, 'public')}`,
);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
