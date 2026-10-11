// Copies the assets of the active brand direction (@nexus-mail/brand, directions/aktywny.txt) into the app:
// icons, splash, notification icon and the images of the store listings. The files are generated, never edited
// by hand and not kept in git; `app.config.ts` and fastlane read them from `assets/brand/` and `fastlane/`.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const brand = resolve(root, '../../packages/brand');
const direction = readFileSync(join(brand, 'directions/aktywny.txt'), 'utf8').trim();
const dist = join(brand, 'dist', direction);

// Only an approved or the temporary neutral direction may be built into the app (see packages/brand/scripts/mark.py).
const definition = JSON.parse(readFileSync(join(brand, 'directions', `${direction}.json`), 'utf8'));
if (!['zatwierdzony', 'tymczasowy'].includes(definition.status)) {
  console.error(
    `The brand direction "${direction}" has the status "${definition.status ?? 'none'}" and cannot be used in the app; set an approved or temporary direction (e.g. neutralny) in packages/brand/directions/aktywny.txt.`,
  );
  process.exit(1);
}

if (!existsSync(join(dist, 'index.json'))) {
  const generated = spawnSync('python3', [join(brand, 'scripts/build-assets.py')], { stdio: 'inherit' });
  if (generated.status !== 0) {
    console.error('The brand generator failed (it needs python3 and rsvg-convert).');
    process.exit(1);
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
const dark = join(dist, 'ios/AppIcon.appiconset/AppIcon-dark-1024.png');
if (existsSync(dark)) cpSync(dark, join(target, 'ios-icon-dark.png'));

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
