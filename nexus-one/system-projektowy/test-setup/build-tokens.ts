import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Tests read the generated outputs, so they always run against a fresh token build.
export default function setup() {
  execFileSync(
    process.execPath,
    [fileURLToPath(new URL('../packages/tokens/scripts/build.mjs', import.meta.url))],
    {
      stdio: 'inherit',
    },
  );
}
