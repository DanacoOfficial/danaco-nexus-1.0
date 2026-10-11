// Copies the web assets of the active brand direction (directions/aktywny.txt) into one web application:
// favicon, dark favicon and Apple icon to `public/icons/`, the mark of the `Logo` component to `public/brand/`.
// The files are generated, never edited by hand and not kept in git.
//
// Usage: node sync-web.mjs <application directory>
//
// Only an approved ("zatwierdzony") or the temporary neutral ("tymczasowy") direction is accepted, like
// the desktop and mobile applications do (see mark.py). When the generator cannot run on this machine
// (no python3 or rsvg-convert) the script says so and leaves the application without a mark; the
// application shows no logo and no icons then, which is the state before any mark existed.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const USABLE_STATUSES = ['zatwierdzony', 'tymczasowy'];
const ICONS = ['favicon.svg', 'favicon-dark.svg', 'favicon.ico', 'apple-touch-icon.png'];
// Icons of the web app manifest (the webmail is installable); an application without a manifest ignores them.
const MANIFEST_ICONS = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

const brand = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(join(target, 'package.json'))) {
  console.error('Usage: node sync-web.mjs <application directory with a package.json>');
  process.exit(1);
}

const direction = readFileSync(join(brand, 'directions/aktywny.txt'), 'utf8').trim();
const definition = JSON.parse(readFileSync(join(brand, 'directions', `${direction}.json`), 'utf8'));
if (!USABLE_STATUSES.includes(definition.status)) {
  console.error(
    `The brand direction "${direction}" has the status "${definition.status ?? 'none'}" and cannot be used in an application; set an approved or temporary direction (e.g. neutralny) in packages/brand/directions/aktywny.txt.`,
  );
  process.exit(1);
}

const dist = join(brand, 'dist', direction);
if (!existsSync(join(dist, 'index.json'))) {
  const generated = spawnSync('python3', [join(brand, 'scripts/build-assets.py')], { stdio: 'inherit' });
  if (generated.status !== 0) {
    console.warn(
      `Brand assets were not generated (the generator needs python3 and rsvg-convert); ${target} stays without a mark.`,
    );
    process.exit(0);
  }
}

const copy = (from, folder, name) => {
  mkdirSync(join(target, 'public', folder), { recursive: true });
  copyFileSync(join(dist, from), join(target, 'public', folder, name));
};
for (const file of ICONS) copy(join('web', file), 'icons', file);
for (const file of MANIFEST_ICONS) if (existsSync(join(dist, 'web', file))) copy(join('web', file), 'icons', file);
copy(join('svg', 'logo-mark.json'), 'brand', 'logo-mark.json');
console.log(`${direction}: ${ICONS.length + 1} files copied to ${join(target, 'public')}`);
