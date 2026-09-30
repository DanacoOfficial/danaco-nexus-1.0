import { sql } from 'kysely';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { testDatabase } from '../../test/support/database.js';
import { createDatabase, migrateToLatest } from './database.js';
import { MIGRATIONS, StaticMigrationProvider } from './migrations.js';

const db = testDatabase();
afterAll(() => db.destroy());

describe('database migrations', () => {
  it('reports an up-to-date schema on the second run', async () => {
    expect(await migrateToLatest(db)).toEqual([]);
  });

  it('creates the expected tables and the case-insensitive e-mail index', async () => {
    const tables = await sql<{ table_name: string }>`
      SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`.execute(
      db,
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual(
      expect.arrayContaining([
        'users',
        'oidc_payloads',
        'signing_keys',
        'webauthn_credentials',
        'security_events',
      ]),
    );
    await db
      .insertInto('users')
      .values({ email: 'Case@Example.com', display_name: 'A', status: 'active' })
      .execute();
    await expect(
      db
        .insertInto('users')
        .values({ email: 'case@example.com', display_name: 'B', status: 'active' })
        .execute(),
    ).rejects.toThrow(/users_email_key/);
    await db.deleteFrom('users').execute();
  });

  it('exposes migrations through the static provider and refuses to reverse the initial schema', async () => {
    const migrations = await new StaticMigrationProvider().getMigrations();
    expect(Object.keys(migrations)).toEqual(Object.keys(MIGRATIONS));
    await expect(migrations['2026-09-29-001-initial']!.down!(db)).rejects.toThrow(/not reversible/);
  });

  it('reports the failing migration by name', async () => {
    const unreachable = createDatabase('postgres://nobody:wrong@127.0.0.1:1/none', 1);
    await expect(migrateToLatest(unreachable)).rejects.toThrow(/Migration \(none\) failed/);
    await unreachable.destroy();
  });
});

describe('migrations on an empty database', () => {
  it('builds the whole schema from scratch and names a migration that fails', async () => {
    const url = new URL(inject('databaseUrl'));
    const name = `accounts_migration_${Date.now()}`;
    await sql.raw(`CREATE DATABASE ${name}`).execute(db);
    url.pathname = `/${name}`;
    const fresh = createDatabase(url.toString(), 1);
    try {
      expect(await migrateToLatest(fresh)).toEqual(Object.keys(MIGRATIONS));
    } finally {
      await fresh.destroy();
    }
    const brokenName = `${name}_broken`;
    await sql.raw(`CREATE DATABASE ${brokenName}`).execute(db);
    url.pathname = `/${brokenName}`;
    const broken = createDatabase(url.toString(), 1);
    try {
      await sql`CREATE TABLE organizations (id integer)`.execute(broken);
      await expect(migrateToLatest(broken)).rejects.toThrow(/Migration 2026-09-29-001-initial failed/);
    } finally {
      await broken.destroy();
      await sql.raw(`DROP DATABASE ${name}`).execute(db);
      await sql.raw(`DROP DATABASE ${brokenName}`).execute(db);
    }
  });
});
