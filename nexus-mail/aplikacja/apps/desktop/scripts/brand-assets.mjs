// Locates the generated assets of the active brand direction (@nexus-mail/brand), generating them when missing.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const brand = resolve(here, '../../../packages/brand');

export function brandDist() {
  const direction = readFileSync(join(brand, 'directions/aktywny.txt'), 'utf8').trim();
  const dist = join(brand, 'dist', direction);
  if (!existsSync(join(dist, 'index.json'))) {
    const generated = spawnSync('python3', [join(brand, 'scripts/build-assets.py')], { stdio: 'inherit' });
    if (generated.status !== 0)
      throw new Error('The brand generator failed (it needs python3 and rsvg-convert).');
  }
  return { direction, dist };
}
