// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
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
