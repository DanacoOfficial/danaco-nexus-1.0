import type { TestProject } from 'vitest/node';
// Relative import: global setup runs outside the per-project resolve conditions.
import { startTestInfrastructure } from '../../../../packages/service-kit/src/testing/index';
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
