// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/unit/schema.test.ts
// Responsibility:   Implements schema.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import * as schema from '../../src/database/schema';

describe('database schema', () => {
  const tables = Object.values(schema as Record<string, unknown>).filter(
    (value): value is PgTable => value instanceof PgTable,
  );

  it('declares tables', () => {
    expect(tables.length).toBeGreaterThan(10);
  });

  it('resolves every foreign key to a declared column of a declared table', () => {
    const known = new Set(tables.map((table) => getTableConfig(table).name));
    for (const table of tables) {
      for (const foreignKey of getTableConfig(table).foreignKeys) {
        const reference = foreignKey.reference();
        expect(known.has(getTableConfig(reference.foreignTable).name)).toBe(true);
        expect(reference.foreignColumns.length).toBe(reference.columns.length);
      }
    }
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
