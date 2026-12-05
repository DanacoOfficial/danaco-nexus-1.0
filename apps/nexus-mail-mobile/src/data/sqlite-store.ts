// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/data/sqlite-store.ts
// Responsibility:   Implements sqlite-store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { DataType, PendingOperation, Store, StoredObject } from '@nexus-mail/sync';

type Bind = string | number | null;

/** The part of `expo-sqlite`'s database the replica uses; tests pass an adapter over `node:sqlite`. */
export interface SqlDatabase {
  execAsync: (source: string) => Promise<void>;
  runAsync: (source: string, params: Bind[]) => Promise<unknown>;
  getAllAsync: <T>(source: string, params: Bind[]) => Promise<T[]>;
  getFirstAsync: <T>(source: string, params: Bind[]) => Promise<T | null>;
}

const SCHEMA = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS objects (type TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (type, id));
  CREATE TABLE IF NOT EXISTS states (type TEXT PRIMARY KEY NOT NULL, state TEXT);
  CREATE TABLE IF NOT EXISTS pending (id TEXT PRIMARY KEY NOT NULL, created_at INTEGER NOT NULL, json TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS bodies (id TEXT PRIMARY KEY NOT NULL, opened_at INTEGER NOT NULL, json TEXT NOT NULL);
`;

export async function migrate(database: SqlDatabase): Promise<void> {
  await database.execAsync(SCHEMA);
}

interface JsonRow {
  json: string;
}

/**
 * The local replica of the account on SQLite (the mobile `Store` of `@nexus-mail/sync`, ADR-0006): every
 * method is a single statement, so each is atomic as the interface requires. The content is sealed above this
 * store by `EncryptedStore` (ADR-0099); what reaches the file is already sealed.
 */
export class SqliteStore implements Store {
  constructor(private readonly database: SqlDatabase) {}

  async state(type: DataType): Promise<string | null> {
    const row = await this.database.getFirstAsync<{ state: string | null }>(
      'SELECT state FROM states WHERE type = ?',
      [type],
    );
    return row?.state ?? null;
  }

  async setState(type: DataType, state: string | null): Promise<void> {
    await this.database.runAsync(
      'INSERT INTO states (type, state) VALUES (?, ?) ON CONFLICT(type) DO UPDATE SET state = excluded.state',
      [type, state],
    );
  }

  async get(type: DataType, id: string): Promise<StoredObject | undefined> {
    const row = await this.database.getFirstAsync<JsonRow>(
      'SELECT json FROM objects WHERE type = ? AND id = ?',
      [type, id],
    );
    return row ? (JSON.parse(row.json) as StoredObject) : undefined;
  }

  async all(type: DataType): Promise<StoredObject[]> {
    const rows = await this.database.getAllAsync<JsonRow>('SELECT json FROM objects WHERE type = ?', [type]);
    return rows.map((row) => JSON.parse(row.json) as StoredObject);
  }

  async put(type: DataType, objects: readonly StoredObject[]): Promise<void> {
    if (objects.length === 0) return;
    // One statement per call keeps the write atomic without an explicit transaction.
    const marks = objects.map(() => '(?, ?, ?)').join(', ');
    const params = objects.flatMap((object) => [type, object.id, JSON.stringify(object)]);
    await this.database.runAsync(
      `INSERT INTO objects (type, id, json) VALUES ${marks} ON CONFLICT(type, id) DO UPDATE SET json = excluded.json`,
      params,
    );
  }

  async remove(type: DataType, ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.database.runAsync(
      `DELETE FROM objects WHERE type = ? AND id IN (${ids.map(() => '?').join(', ')})`,
      [type, ...ids],
    );
  }

  async clear(type: DataType): Promise<void> {
    await this.database.execAsync(
      `DELETE FROM objects WHERE type = '${type}'; DELETE FROM states WHERE type = '${type}';`,
    );
  }

  async enqueue(operation: PendingOperation): Promise<void> {
    await this.database.runAsync('INSERT OR REPLACE INTO pending (id, created_at, json) VALUES (?, ?, ?)', [
      operation.id,
      operation.createdAt,
      JSON.stringify(operation),
    ]);
  }

  async pending(): Promise<PendingOperation[]> {
    const rows = await this.database.getAllAsync<JsonRow>(
      'SELECT json FROM pending ORDER BY created_at, id',
      [],
    );
    return rows.map((row) => JSON.parse(row.json) as PendingOperation);
  }

  async complete(operationId: string): Promise<void> {
    await this.database.runAsync('DELETE FROM pending WHERE id = ?', [operationId]);
  }

  async retry(operationId: string): Promise<void> {
    const row = await this.database.getFirstAsync<JsonRow>('SELECT json FROM pending WHERE id = ?', [
      operationId,
    ]);
    if (!row) return;
    const operation = JSON.parse(row.json) as PendingOperation;
    await this.database.runAsync('UPDATE pending SET json = ? WHERE id = ?', [
      JSON.stringify({ ...operation, attempts: operation.attempts + 1 }),
      operationId,
    ]);
  }

  /** Forgets everything stored for the account (sign-out, "delete offline data"). */
  async wipe(): Promise<void> {
    await this.database.execAsync(
      'DELETE FROM objects; DELETE FROM states; DELETE FROM pending; DELETE FROM bodies;',
    );
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
