// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/database/db.ts
// Responsibility:   Implements db.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

export type Database = PostgresJsDatabase<typeof schema>;
export const DATABASE = Symbol('DATABASE');
export const SQL_CLIENT = Symbol('SQL_CLIENT');

export function createDatabase(url: string, max = 10): { db: Database; client: postgres.Sql } {
  const client = postgres(url, {
    max,
    idle_timeout: 30,
    connect_timeout: 10,
    types: { bigint: postgres.BigInt },
  });
  return { db: drizzle(client, { schema }), client };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
