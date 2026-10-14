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
