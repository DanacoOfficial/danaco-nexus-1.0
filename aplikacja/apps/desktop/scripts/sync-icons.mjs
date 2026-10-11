// Copies the desktop icons of the active brand direction into the Tauri project. The files are generated
// by @nexus-mail/brand (directions/aktywny.txt), never edited by hand and not kept in git.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brandDist } from './brand-assets.mjs';

const target = resolve(dirname(fileURLToPath(import.meta.url)), '../src-tauri/icons');
const { direction, dist } = brandDist();

const FILES = ['32x32.png', '128x128.png', '128x128@2x.png', 'icon.icns', 'icon.ico', 'icon.png'];
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const file of FILES) cpSync(join(dist, 'desktop', file), join(target, file));
console.log(`Icons of the direction "${direction}" copied to src-tauri/icons.`);
