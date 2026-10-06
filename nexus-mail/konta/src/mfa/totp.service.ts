import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { generateSecret, generateURI, verify } from 'otplib';
import { Errors } from '../common/errors.js';
import { SECRET_BOX } from '../crypto/secret-box.provider.js';
import type { SecretBox } from '../crypto/secret-box.js';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';

const ISSUER = 'Nexus';
/** One period back and none forward (RFC 6238 §5.2 recommends at most one step of network delay). */
const TOLERANCE: [number, number] = [30, 0];

export interface TotpEnrollment {
  secret: string;
  otpauthUri: string;
}

/** TOTP (RFC 6238) with secrets encrypted at rest and replay protection by the last accepted time step. */
@Injectable()
export class TotpService {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    @Inject(SECRET_BOX) private readonly box: SecretBox,
  ) {}

  private associated(userId: string): string {
    return `totp:${userId}`;
  }

  /** Starts (or restarts) enrollment; the factor becomes active only after `confirm`. */
  async begin(userId: string, accountLabel: string): Promise<TotpEnrollment> {
    const secret = generateSecret({ length: 20 });
    const sealed = this.box.seal(secret, this.associated(userId));
    await this.db
      .insertInto('totp_credentials')
      .values({ user_id: userId, secret_encrypted: sealed, confirmed_at: null, last_used_step: null })
      .onConflict((conflict) =>
        conflict
          .column('user_id')
          .doUpdateSet({ secret_encrypted: sealed, confirmed_at: null, last_used_step: null }),
      )
      .execute();
    return { secret, otpauthUri: generateURI({ issuer: ISSUER, label: accountLabel, secret }) };
  }

  async confirm(userId: string, code: string, now = new Date()): Promise<void> {
    const row = await this.db
      .selectFrom('totp_credentials')
      .selectAll()
      .where('user_id', '=', userId)
      .executeTakeFirst();
    if (!row || row.confirmed_at !== null) throw Errors.notFound('A pending authenticator enrollment');
    const step = await this.check(userId, row.secret_encrypted, code, null, now);
    if (step === null) throw Errors.invalidSecondFactor();
    await this.db
      .updateTable('totp_credentials')
      .set({ confirmed_at: now, last_used_step: step })
      .where('user_id', '=', userId)
      .execute();
  }

  async isEnabled(userId: string): Promise<boolean> {
    const row = await this.db
      .selectFrom('totp_credentials')
      .select('confirmed_at')
      .where('user_id', '=', userId)
      .executeTakeFirst();
    return row?.confirmed_at != null;
  }

  /**
   * Verifies a code of a confirmed authenticator. The accepted time step is stored with a compare-and-set,
   * so the same code cannot be used twice, even by two concurrent requests.
   */
  async verify(userId: string, code: string, now = new Date()): Promise<boolean> {
    const row = await this.db
      .selectFrom('totp_credentials')
      .selectAll()
      .where('user_id', '=', userId)
      .executeTakeFirst();
    if (!row || row.confirmed_at === null) return false;
    const last = row.last_used_step === null ? null : Number(row.last_used_step);
    const step = await this.check(userId, row.secret_encrypted, code, last, now);
    if (step === null) return false;
    const updated = await this.db
      .updateTable('totp_credentials')
      .set({ last_used_step: step })
      .where('user_id', '=', userId)
      .where((eb) =>
        last === null ? eb('last_used_step', 'is', null) : eb('last_used_step', '=', String(last)),
      )
      .executeTakeFirst();
    return Number(updated.numUpdatedRows) === 1;
  }

  async disable(userId: string): Promise<void> {
    await this.db.deleteFrom('totp_credentials').where('user_id', '=', userId).execute();
  }

  private async check(
    userId: string,
    sealed: string,
    code: string,
    afterStep: number | null,
    now: Date,
  ): Promise<number | null> {
    if (!/^\d{6}$/.test(code)) return null;
    const secret = this.box.open(sealed, this.associated(userId));
    const result = await verify({
      secret,
      token: code,
      epoch: Math.floor(now.getTime() / 1000),
      epochTolerance: TOLERANCE,
      ...(afterStep === null ? {} : { afterTimeStep: afterStep }),
    });
    return result.valid && 'timeStep' in result ? result.timeStep : null;
  }
}
