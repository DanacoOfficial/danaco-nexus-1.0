// Locates the generated assets of the active brand direction (@nexus-mail/brand), generating them when missing.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const brand = resolve(here, '../../../packages/brand');

// Statuses of a direction that may be built into the app (see packages/brand/scripts/mark.py): approved by the owner
// or the temporary neutral direction. A candidate or the unapproved current mark is refused.
const USABLE_STATUSES = ['zatwierdzony', 'tymczasowy'];

export function brandDist() {
  const direction = readFileSync(join(brand, 'directions/aktywny.txt'), 'utf8').trim();
  const definition = JSON.parse(readFileSync(join(brand, 'directions', `${direction}.json`), 'utf8'));
  if (!USABLE_STATUSES.includes(definition.status))
    throw new Error(
      `The brand direction "${direction}" has the status "${definition.status ?? 'none'}" and cannot be used in the app; set an approved or temporary direction (e.g. neutralny) in packages/brand/directions/aktywny.txt.`,
    );
  const dist = join(brand, 'dist', direction);
  if (!existsSync(join(dist, 'index.json'))) {
    const generated = spawnSync('python3', [join(brand, 'scripts/build-assets.py')], { stdio: 'inherit' });
    if (generated.status !== 0)
      throw new Error('The brand generator failed (it needs python3 and rsvg-convert).');
  }
  return { direction, dist };
}
