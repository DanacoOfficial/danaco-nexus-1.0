import { randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { hashToken } from '../crypto/tokens.js';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE_COUNT = 10;

function newCode(): string {
  const characters = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `${characters.slice(0, 5)}-${characters.slice(5)}`;
}

function normalize(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Ten single-use recovery codes (≈ 49 bits each). Stored as SHA-256: the codes are random and long
 * enough that a slow hash adds nothing, and verification must scan the user's unused codes.
 */
@Injectable()
export class BackupCodesService {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  /** Replaces all codes of the user and returns the new ones — the only time they are visible. */
  async regenerate(userId: string): Promise<string[]> {
    const codes = Array.from({ length: CODE_COUNT }, newCode);
    await this.db.transaction().execute(async (trx) => {
      await trx.deleteFrom('backup_codes').where('user_id', '=', userId).execute();
      await trx
        .insertInto('backup_codes')
        .values(codes.map((code) => ({ user_id: userId, code_hash: hashToken(normalize(code)) })))
        .execute();
    });
    return codes;
  }

  async consume(userId: string, code: string, now = new Date()): Promise<boolean> {
    const result = await this.db
      .updateTable('backup_codes')
      .set({ used_at: now })
      .where('user_id', '=', userId)
      .where('code_hash', '=', hashToken(normalize(code)))
      .where('used_at', 'is', null)
      .executeTakeFirst();
    return Number(result.numUpdatedRows) === 1;
  }

  async remaining(userId: string): Promise<number> {
    const row = await this.db
      .selectFrom('backup_codes')
      .select((eb) => eb.fn.countAll<string>().as('count'))
      .where('user_id', '=', userId)
      .where('used_at', 'is', null)
      .executeTakeFirstOrThrow();
    return Number(row.count);
  }

  async clear(userId: string): Promise<void> {
    await this.db.deleteFrom('backup_codes').where('user_id', '=', userId).execute();
  }
}
