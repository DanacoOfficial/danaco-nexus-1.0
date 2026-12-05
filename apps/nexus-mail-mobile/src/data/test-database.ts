// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/data/test-database.ts
// Responsibility:   Implements test-database.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { DatabaseSync } from 'node:sqlite';
import type { SqlDatabase } from './sqlite-store';

type Bind = string | number | null;

/** SQLite in memory for tests, behind the interface of `expo-sqlite`; the real SQL runs, only the driver differs. */
export function memoryDatabase(): SqlDatabase {
  const database = new DatabaseSync(':memory:');
  return {
    execAsync: (source) => {
      database.exec(source);
      return Promise.resolve();
    },
    runAsync: (source, params: Bind[]) => Promise.resolve(database.prepare(source).run(...params)),
    getAllAsync: <T>(source: string, params: Bind[]) =>
      Promise.resolve(database.prepare(source).all(...params) as T[]),
    getFirstAsync: <T>(source: string, params: Bind[]) =>
      Promise.resolve((database.prepare(source).get(...params) as T | undefined) ?? null),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
