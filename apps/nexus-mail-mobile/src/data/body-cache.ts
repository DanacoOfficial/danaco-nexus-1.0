// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/data/body-cache.ts
// Responsibility:   Implements body-cache.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email } from '@nexus-mail/jmap-client';
import type { Sealer } from '@nexus-mail/sync';
import type { SqlDatabase } from './sqlite-store';

/** A sealed row is the JSON the sealer returned (`iv` and `data`); a row from before sealing is the message itself. */
const looksSealed = (value: unknown): boolean =>
  typeof value === 'object' && value !== null && 'iv' in value && 'data' in value && !('id' in value);

/** Messages opened recently, kept whole so they can be read without a connection. */
export const BODY_CACHE_LIMIT = 200;

export class BodyCache {
  constructor(
    private readonly database: SqlDatabase,
    private readonly now: () => number = Date.now,
    private readonly limit = BODY_CACHE_LIMIT,
    private readonly sealer: Sealer | null = null,
  ) {}

  async get(id: string): Promise<Email | undefined> {
    const row = await this.database.getFirstAsync<{ json: string }>('SELECT json FROM bodies WHERE id = ?', [
      id,
    ]);
    if (!row) return undefined;
    const parsed: unknown = JSON.parse(row.json);
    if (this.sealer && looksSealed(parsed)) return JSON.parse(await this.sealer.open(row.json)) as Email;
    return parsed as Email;
  }

  async put(email: Email): Promise<void> {
    const json = this.sealer ? await this.sealer.seal(JSON.stringify(email)) : JSON.stringify(email);
    await this.database.runAsync(
      'INSERT INTO bodies (id, opened_at, json) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET opened_at = excluded.opened_at, json = excluded.json',
      [email.id, this.now(), json],
    );
    await this.database.runAsync(
      'DELETE FROM bodies WHERE id NOT IN (SELECT id FROM bodies ORDER BY opened_at DESC, id LIMIT ?)',
      [this.limit],
    );
  }

  async remove(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.database.runAsync(`DELETE FROM bodies WHERE id IN (${ids.map(() => '?').join(', ')})`, [
      ...ids,
    ]);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
