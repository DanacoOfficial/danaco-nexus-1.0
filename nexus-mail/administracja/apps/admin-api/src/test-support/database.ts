import { newDb } from 'pg-mem';
import { migrate, type SqlClient } from '../database.js';

/** A migrated in-memory PostgreSQL for unit tests. */
export async function memoryDatabase(): Promise<SqlClient> {
  const db = newDb();
  const { Pool } = db.adapters.createPg() as { Pool: new () => SqlClient };
  const pool = new Pool();
  await migrate(pool);
  return pool;
}
