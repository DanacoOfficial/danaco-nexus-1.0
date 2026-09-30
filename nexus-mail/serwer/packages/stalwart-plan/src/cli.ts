#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { containerEnvironment } from './container.js';
import { parsePlanEnvironment } from './environment.js';
import { environmentSecrets, renderPlan } from './plan.js';

/**
 * `stalwart-plan <environment.json>` prints the NDJSON plan for `stalwart-cli apply --stdin`;
 * `stalwart-plan --container` takes the environment from variables instead (see `containerEnvironment`).
 * Secrets are read from the process environment at render time and never written to disk.
 */
export function run(argv: readonly string[], env: NodeJS.ProcessEnv, write: (text: string) => void): number {
  const [environmentPath] = argv;
  if (environmentPath === undefined) {
    write('usage: stalwart-plan <environment.json> | stalwart-plan --container\n');
    return 2;
  }
  const environment =
    environmentPath === '--container'
      ? containerEnvironment(env)
      : parsePlanEnvironment(JSON.parse(readFileSync(environmentPath, 'utf8')) as unknown);
  write(renderPlan(environment, environmentSecrets(env)));
  return 0;
}

/* v8 ignore start */
if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  try {
    process.exitCode = run(process.argv.slice(2), process.env, (text) => process.stdout.write(text));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
/* v8 ignore stop */
