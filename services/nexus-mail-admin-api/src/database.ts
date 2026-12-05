// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/database.ts
// Responsibility:   Implements database.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** The subset of `pg.Pool` the admin API uses; tests pass an in-memory PostgreSQL (pg-mem). */
export interface SqlClient {
  // The row type is chosen by the caller, as with pg's own typing; it appears only in the result.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  query<Row extends object = Record<string, unknown>>(
    text: string,
    values?: readonly unknown[],
  ): Promise<{ rows: Row[]; rowCount: number | null }>;
}

const MIGRATIONS = [
  {
    id: '0001-portal-roles-and-audit',
    sql: `
      CREATE TABLE portal_roles (
        subject text NOT NULL,
        organization_id text,
        role text NOT NULL CHECK (role IN ('owner', 'admin', 'helpdesk', 'auditor')),
        granted_by text,
        granted_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX portal_roles_subject_org ON portal_roles (subject, coalesce(organization_id, ''));
      CREATE TABLE portal_audit (
        id bigserial PRIMARY KEY,
        at timestamptz NOT NULL DEFAULT now(),
        actor text NOT NULL,
        role text,
        operation text NOT NULL,
        organization_id text,
        target text,
        outcome text NOT NULL CHECK (outcome IN ('allowed', 'denied', 'failed')),
        reason text
      );
      CREATE INDEX portal_audit_org_at ON portal_audit (organization_id, at DESC);
    `,
  },
] as const;

/** Applies pending migrations; returns the identifiers applied by this call. */
export async function migrate(client: SqlClient): Promise<string[]> {
  const existing = await client.query<{ count: string | number }>(
    "SELECT count(*) AS count FROM information_schema.tables WHERE table_schema = current_schema() AND table_name = 'schema_migrations'",
  );
  if (!existing.rows.some((row) => Number(row.count) > 0))
    await client.query(
      'CREATE TABLE schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
  const applied = new Set(
    (await client.query<{ id: string }>('SELECT id FROM schema_migrations')).rows.map((row) => row.id),
  );
  const done: string[] = [];
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    await client.query(migration.sql);
    await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [migration.id]);
    done.push(migration.id);
  }
  return done;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
