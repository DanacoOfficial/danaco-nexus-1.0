// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/database/database.ts
// Responsibility:   Implements database.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { MIGRATIONS } from './migrations.js';

/** The subset of `pg.Pool` the control plane uses; tests pass an in-memory PostgreSQL. */
export interface SqlClient {
  // The row type is chosen by the caller, as with pg's own typing; it appears only in the result.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  query<Row extends object = Record<string, unknown>>(
    text: string,
    values?: readonly unknown[],
  ): Promise<{ rows: Row[]; rowCount: number | null }>;
}

export interface SqlPool extends SqlClient {
  connect(): Promise<SqlClient & { release(): void }>;
  end(): Promise<void>;
}

export const SQL_POOL = Symbol('SQL_POOL');

export async function inTransaction<T>(pool: SqlPool, work: (client: SqlClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/** Key of the advisory lock that lets only one instance apply migrations at a time. */
const MIGRATION_LOCK_KEY = 7_210_001;

/**
 * Applies pending migrations; returns the identifiers applied by this call. Instances that start together
 * wait for each other on an advisory lock, so a migration never runs twice at the same moment.
 */
export async function migrate(pool: SqlPool): Promise<string[]> {
  const lock = await pool.connect();
  try {
    await lock.query(`SELECT pg_advisory_lock(${MIGRATION_LOCK_KEY})`);
    return await applyMigrations(pool);
  } finally {
    try {
      await lock.query(`SELECT pg_advisory_unlock(${MIGRATION_LOCK_KEY})`);
    } finally {
      lock.release();
    }
  }
}

async function applyMigrations(pool: SqlPool): Promise<string[]> {
  const existing = await pool.query<{ count: string | number }>(
    "SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = 'schema_migrations'",
  );
  if (!existing.rows.some((row) => Number(row.count) > 0)) {
    await pool.query(
      'CREATE TABLE schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
  }
  const applied = new Set(
    (await pool.query<{ id: string }>('SELECT id FROM schema_migrations')).rows.map((row) => row.id),
  );
  const done: string[] = [];
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    await inTransaction(pool, async (client) => {
      await client.query(migration.sql);
      await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [migration.id]);
    });
    done.push(migration.id);
  }
  return done;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
