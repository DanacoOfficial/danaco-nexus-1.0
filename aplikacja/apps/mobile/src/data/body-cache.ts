import type { Email } from '@nexus-mail/jmap-client';
import type { SqlDatabase } from './sqlite-store';

/** Messages opened recently, kept whole so they can be read without a connection. */
export const BODY_CACHE_LIMIT = 200;

export class BodyCache {
  constructor(
    private readonly database: SqlDatabase,
    private readonly now: () => number = Date.now,
    private readonly limit = BODY_CACHE_LIMIT,
  ) {}

  async get(id: string): Promise<Email | undefined> {
    const row = await this.database.getFirstAsync<{ json: string }>('SELECT json FROM bodies WHERE id = ?', [
      id,
    ]);
    return row ? (JSON.parse(row.json) as Email) : undefined;
  }

  async put(email: Email): Promise<void> {
    await this.database.runAsync(
      'INSERT INTO bodies (id, opened_at, json) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET opened_at = excluded.opened_at, json = excluded.json',
      [email.id, this.now(), JSON.stringify(email)],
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
