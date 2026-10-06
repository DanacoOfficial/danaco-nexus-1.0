import { Kysely, PostgresDialect } from 'kysely';
import { Migrator } from 'kysely/migration';
import pg from 'pg';
import { StaticMigrationProvider } from './migrations.js';
import type { Database } from './schema.js';

export const DATABASE = Symbol('DATABASE');

export function createDatabase(url: string, poolMax: number): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: url, max: poolMax }) }),
  });
}

/** Applies pending migrations; throws with the failing migration name so start-up stops before serving. */
export async function migrateToLatest(db: Kysely<Database>): Promise<string[]> {
  const migrator = new Migrator({ db, provider: new StaticMigrationProvider() });
  const { error, results } = await migrator.migrateToLatest();
  const failed = results?.find((result) => result.status === 'Error');
  if (error !== undefined || failed !== undefined) {
    const reason = error instanceof Error ? error.message : 'unknown error';
    throw new Error(`Migration ${failed?.migrationName ?? '(none)'} failed: ${reason}`);
  }
  return (results ?? []).map((result) => result.migrationName);
}
