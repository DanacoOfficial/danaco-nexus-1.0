import { Inject, Injectable } from '@nestjs/common';
import { sql, type Kysely } from 'kysely';
import { Errors } from '../common/errors.js';
import { generateToken, hashToken } from '../crypto/tokens.js';
import { DATABASE } from '../database/database.js';
import type { Database, TokenPurpose } from '../database/schema.js';

const LIFETIME_MS: Record<TokenPurpose, number> = {
  email_verification: 24 * 3600_000,
  email_change: 24 * 3600_000,
  password_reset: 3600_000,
};

export interface ConsumedToken {
  userId: string;
  newEmail: string | null;
}

/** Single-use tokens sent in e-mail links; issuing a new one invalidates earlier ones of the same purpose. */
@Injectable()
export class VerificationTokensService {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async issue(
    userId: string,
    purpose: TokenPurpose,
    newEmail: string | null = null,
    now = new Date(),
  ): Promise<string> {
    const token = generateToken();
    await this.db.transaction().execute(async (trx) => {
      await trx
        .updateTable('verification_tokens')
        .set({ consumed_at: now })
        .where('user_id', '=', userId)
        .where('purpose', '=', purpose)
        .where('consumed_at', 'is', null)
        .execute();
      await trx
        .insertInto('verification_tokens')
        .values({
          user_id: userId,
          purpose,
          token_hash: hashToken(token),
          new_email: newEmail,
          expires_at: new Date(now.getTime() + LIFETIME_MS[purpose]),
        })
        .execute();
    });
    return token;
  }

  /** Owner of a valid, unused token without using it up — lets callers validate input first. */
  async peek(token: string, purpose: TokenPurpose, now = new Date()): Promise<ConsumedToken> {
    const row = await this.db
      .selectFrom('verification_tokens')
      .select(['user_id', 'new_email'])
      .where('token_hash', '=', hashToken(token))
      .where('purpose', '=', purpose)
      .where('consumed_at', 'is', null)
      .where('expires_at', '>', now)
      .executeTakeFirst();
    if (!row) throw Errors.invalidToken();
    return { userId: row.user_id, newEmail: row.new_email };
  }

  /** Marks the token used in the same statement that checks it, so two concurrent uses cannot both succeed. */
  async consume(token: string, purpose: TokenPurpose, now = new Date()): Promise<ConsumedToken> {
    const row = await this.db
      .updateTable('verification_tokens')
      .set({ consumed_at: now })
      .where('token_hash', '=', hashToken(token))
      .where('purpose', '=', purpose)
      .where('consumed_at', 'is', null)
      .where('expires_at', '>', now)
      .returning(['user_id', 'new_email'])
      .executeTakeFirst();
    if (!row) throw Errors.invalidToken();
    return { userId: row.user_id, newEmail: row.new_email };
  }

  async purgeExpired(now = new Date()): Promise<number> {
    const result = await this.db
      .deleteFrom('verification_tokens')
      .where((eb) =>
        eb.or([
          eb('expires_at', '<', sql<Date>`${now}::timestamptz - interval '7 days'`),
          eb('consumed_at', '<', sql<Date>`${now}::timestamptz - interval '7 days'`),
        ]),
      )
      .executeTakeFirst();
    return Number(result.numDeletedRows);
  }
}
