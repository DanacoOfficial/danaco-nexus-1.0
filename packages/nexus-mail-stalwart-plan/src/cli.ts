#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-stalwart-plan/src/cli.ts
// Responsibility:   Implements cli.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { containerEnvironment } from './container.js';
import { type PlanEnvironment, parsePlanEnvironment } from './environment.js';
import { environmentSecrets, renderPlan } from './plan.js';

const USAGE = 'usage: stalwart-plan <environment.json> [--without-oidc] | stalwart-plan --container\n';

/** First host stage: the issuer is not running yet. */
function withoutOidc(environment: PlanEnvironment): PlanEnvironment {
  return {
    ...environment,
    oidc: null,
    accountCredentials: true,
    domains: environment.domains.map((domain) => ({ ...domain, directory: 'internal' })),
  };
}

/** Prints the NDJSON plan for `stalwart-cli apply --stdin`. */
export function run(argv: readonly string[], env: NodeJS.ProcessEnv, write: (text: string) => void): number {
  const [environmentPath, ...options] = argv;
  if (environmentPath === undefined || options.some((option) => option !== '--without-oidc')) {
    write(USAGE);
    return 2;
  }
  const dropOidc = options.includes('--without-oidc');
  if (environmentPath === '--container' && dropOidc) {
    write(USAGE);
    return 2;
  }
  const environment =
    environmentPath === '--container'
      ? containerEnvironment(env)
      : parsePlanEnvironment(JSON.parse(readFileSync(environmentPath, 'utf8')) as unknown);
  write(renderPlan(dropOidc ? withoutOidc(environment) : environment, environmentSecrets(env)));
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
