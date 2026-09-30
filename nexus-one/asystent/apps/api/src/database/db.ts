import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

export type Database = PostgresJsDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export const DATABASE = Symbol('DATABASE');
export const SQL_CLIENT = Symbol('SQL_CLIENT');

export function createDatabase(url: string, max = 10): { db: Database; client: postgres.Sql } {
  const client = postgres(url, { max, idle_timeout: 30, connect_timeout: 10 });
  return { db: drizzle(client, { schema }), client };
}
