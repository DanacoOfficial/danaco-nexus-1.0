// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/scripts/sync-brand.mjs
// Responsibility:   Implements sync-brand.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Copies the assets of the active brand direction (@nexus-mail/brand, directions/active.txt) into the app:
// icons (the layers of the adaptive icon of Android, the three variants of the icon of iOS), splash, notification icon,
// the logos of the sign-in screen and the images of the store listings. They are taken from the set kept in git
// (`zasoby/<direction>/`); only when it is missing are they generated into `dist/<direction>/`. The copies are never
// edited by hand and are not kept in git; `app.config.ts` and fastlane read them from `assets/brand/` and `fastlane/`.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const brand = resolve(root, '../../packages/nexus-mail-brand');
const direction = readFileSync(join(brand, 'directions/active.txt'), 'utf8').trim();

// Only a direction approved by the owner may be built into the app (see packages/nexus-mail-brand/scripts/mark.py).
const definition = JSON.parse(readFileSync(join(brand, 'directions', `${direction}.json`), 'utf8'));
if (definition.status !== 'zatwierdzony') {
  console.error(
    `The brand direction "${direction}" has the status "${definition.status ?? 'none'}" and cannot be used in the app; set the approved direction in packages/nexus-mail-brand/directions/active.txt.`,
  );
  process.exit(1);
}

let dist = join(brand, 'zasoby', direction);
if (!existsSync(join(dist, 'index.json'))) {
  dist = join(brand, 'dist', direction);
  if (!existsSync(join(dist, 'index.json'))) {
    const generated = spawnSync('python3', [join(brand, 'scripts/build-assets.py')], { stdio: 'inherit' });
    if (generated.status !== 0) {
      console.error('The brand generator failed (it needs python3 and rsvg-convert).');
      process.exit(1);
    }
  }
}

const target = join(root, 'assets/brand');
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
const copy = (from, to) => {
  cpSync(join(dist, from), join(target, to));
};

for (const file of [
  'icon.png',
  'android-icon-background.png',
  'android-icon-foreground.png',
  'android-icon-monochrome.png',
  'splash-icon.png',
  'splash-icon-dark.png',
  'favicon.png',
]) {
  copy(join('expo', file), file);
}
copy('android/drawable-xxxhdpi/ic_stat_notification.png', 'notification-icon.png');
copy('ios/AppIcon.appiconset/AppIcon-marketing-1024.png', 'ios-icon.png');
copy('ios/AppIcon.appiconset/AppIcon-tinted-1024.png', 'ios-icon-tinted.png');
copy('ios/AppIcon.appiconset/AppIcon-dark-1024.png', 'ios-icon-dark.png');

// Logos of the sign-in screen: the set names the 1x file `<name>@1x.png`, React Native looks for `<name>.png`,
// `<name>@2x.png` and `<name>@3x.png` beside each other.
for (const kind of ['horizontal', 'signet']) {
  for (const theme of ['light', 'dark']) {
    const name = `logo-${kind}-${theme}`;
    copy(join('expo', `${name}@1x.png`), `${name}.png`);
    copy(join('expo', `${name}@2x.png`), `${name}@2x.png`);
    copy(join('expo', `${name}@3x.png`), `${name}@3x.png`);
  }
}

// Images of the store listings, where fastlane (Google Play) and the App Store metadata look for them.
for (const locale of ['pl-PL', 'en-US']) {
  const images = join(root, 'fastlane/metadata/android', locale, 'images');
  rmSync(images, { recursive: true, force: true });
  mkdirSync(images, { recursive: true });
  cpSync(join(dist, 'store/play-store-icon-512.png'), join(images, 'icon.png'));
  cpSync(join(dist, 'store/feature-graphic-light-1024x500.png'), join(images, 'featureGraphic.png'));
}
const marketing = join(root, 'fastlane/metadata/ios');
mkdirSync(marketing, { recursive: true });
cpSync(join(dist, 'store/app-store-1024.png'), join(marketing, 'app-store-icon.png'));

console.log(`Assets of the direction "${direction}" copied to assets/brand and fastlane.`);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
