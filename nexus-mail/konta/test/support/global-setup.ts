import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis';
import type { TestProject } from 'vitest/node';
import { createDatabase, migrateToLatest } from '../../src/database/database.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
    valkeyUrl: string;
  }
}

let postgres: StartedPostgreSqlContainer | undefined;
let valkey: StartedRedisContainer | undefined;

/**
 * Starts PostgreSQL 18 and Valkey in containers (Testcontainers) unless TEST_DATABASE_URL and
 * TEST_VALKEY_URL point at running instances, then applies the migrations once for the whole run.
 */
export async function setup(project: TestProject): Promise<void> {
  let databaseUrl = process.env['TEST_DATABASE_URL'];
  let valkeyUrl = process.env['TEST_VALKEY_URL'];
  if (!databaseUrl) {
    postgres = await new PostgreSqlContainer('postgres:18-alpine').withDatabase('accounts').start();
    databaseUrl = postgres.getConnectionUri();
  }
  if (!valkeyUrl) {
    valkey = await new RedisContainer('valkey/valkey:8-alpine').start();
    valkeyUrl = valkey.getConnectionUrl();
  }
  const db = createDatabase(databaseUrl, 2);
  await migrateToLatest(db);
  await db.destroy();
  project.provide('databaseUrl', databaseUrl);
  project.provide('valkeyUrl', valkeyUrl);
}

export async function teardown(): Promise<void> {
  await postgres?.stop();
  await valkey?.stop();
}
