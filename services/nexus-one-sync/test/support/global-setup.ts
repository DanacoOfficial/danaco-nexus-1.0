// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/support/global-setup.ts
// Responsibility:   Implements global-setup.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { TestProject } from 'vitest/node';
// Relative import: global setup runs outside the per-project resolve conditions.
import { startTestInfrastructure } from '../../../../packages/nexus-one-service-kit/src/testing/index';
import { runMigrations } from '../../src/database/migrate';

declare module 'vitest' {
  export interface ProvidedContext {
    postgresUrl: string;
    valkeyUrl: string;
  }
}

/** One PostgreSQL and one Valkey container for the whole integration run, migrated once. */
export default async function setup(project: TestProject) {
  const infra = await startTestInfrastructure();
  await runMigrations(infra.postgresUrl);
  project.provide('postgresUrl', infra.postgresUrl);
  project.provide('valkeyUrl', infra.valkeyUrl);
  return () => infra.stop();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
