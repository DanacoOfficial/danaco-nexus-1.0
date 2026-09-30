import { Inject, Injectable } from '@nestjs/common';
import { sql, type Kysely } from 'kysely';
import { DATABASE } from '../database/database.js';
import type { Database, NewUser, User, UserUpdate } from '../database/schema.js';

@Injectable()
export class UsersRepository {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async create(user: NewUser): Promise<User> {
    return this.db.insertInto('users').values(user).returningAll().executeTakeFirstOrThrow();
  }

  async byId(id: string): Promise<User | undefined> {
    return this.db.selectFrom('users').selectAll().where('id', '=', id).executeTakeFirst();
  }

  async byEmail(email: string): Promise<User | undefined> {
    return this.db
      .selectFrom('users')
      .selectAll()
      .where(sql<string>`lower(email)`, '=', email.trim().toLowerCase())
      .executeTakeFirst();
  }

  async update(id: string, changes: UserUpdate): Promise<User> {
    return this.db
      .updateTable('users')
      .set({ ...changes, updated_at: sql<Date>`now()` })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /** Increments the failure counter atomically and returns the new value. */
  async recordFailure(id: string): Promise<number> {
    const row = await this.db
      .updateTable('users')
      .set({ failed_login_count: sql<number>`failed_login_count + 1` })
      .where('id', '=', id)
      .returning('failed_login_count')
      .executeTakeFirstOrThrow();
    return row.failed_login_count;
  }

  /** Minimum password length required by the user's organization, if any. */
  async organizationPasswordMinLength(organizationId: string | null): Promise<number | null> {
    if (!organizationId) return null;
    const row = await this.db
      .selectFrom('organizations')
      .select('password_min_length')
      .where('id', '=', organizationId)
      .executeTakeFirst();
    return row?.password_min_length ?? null;
  }

  async delete(id: string): Promise<void> {
    await this.db.deleteFrom('users').where('id', '=', id).execute();
  }

  async dueForDeletion(now: Date): Promise<User[]> {
    return this.db
      .selectFrom('users')
      .selectAll()
      .where('status', '=', 'deletion_scheduled')
      .where('deletion_scheduled_for', '<=', now)
      .execute();
  }

  async search(query: string, limit: number, offset: number): Promise<{ users: User[]; total: number }> {
    const pattern = `%${query
      .trim()
      .toLowerCase()
      .replace(/[%_\\]/g, (match) => `\\${match}`)}%`;
    const base = this.db
      .selectFrom('users')
      .where((eb) =>
        eb.or([eb(sql`lower(email)`, 'like', pattern), eb(sql`lower(display_name)`, 'like', pattern)]),
      );
    const [users, count] = await Promise.all([
      base.selectAll().orderBy('created_at', 'desc').limit(limit).offset(offset).execute(),
      base.select((eb) => eb.fn.countAll<string>().as('total')).executeTakeFirstOrThrow(),
    ]);
    return { users, total: Number(count.total) };
  }
}
