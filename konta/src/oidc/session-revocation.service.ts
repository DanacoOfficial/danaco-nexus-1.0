import { Inject, Injectable } from '@nestjs/common';
import { type Kysely, type NotNull, sql } from 'kysely';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';

/**
 * Ends sign-in sessions and everything issued through them. A device (browser, desktop or mobile app)
 * corresponds to one provider session; its tokens reference the session by `sessionUid` and a grant by
 * `grantId`, so revoking a device removes the session, its grants and every token of those grants.
 */
@Injectable()
export class SessionRevocationService {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async revokeSession(sessionUid: string): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      const grants = await trx
        .selectFrom('oidc_payloads')
        .select('grant_id')
        .distinct()
        .where('kind', 'in', ['AccessToken', 'RefreshToken', 'AuthorizationCode'])
        .where(sql<string>`payload->>'sessionUid'`, '=', sessionUid)
        .where('grant_id', 'is not', null)
        .$narrowType<{ grant_id: NotNull }>()
        .execute();
      const grantIds = grants.map((grant) => grant.grant_id);
      if (grantIds.length > 0) {
        await trx.deleteFrom('oidc_payloads').where('grant_id', 'in', grantIds).execute();
        await trx
          .deleteFrom('oidc_payloads')
          .where('kind', '=', 'Grant')
          .where('id', 'in', grantIds)
          .execute();
      }
      await trx
        .deleteFrom('oidc_payloads')
        .where('kind', '=', 'Session')
        .where('uid', '=', sessionUid)
        .execute();
      await trx
        .updateTable('devices')
        .set({ revoked_at: new Date() })
        .where('session_uid', '=', sessionUid)
        .execute();
    });
  }

  /** Revokes every session of a user except, optionally, the one performing the change. */
  async revokeAllForUser(userId: string, keepSessionUid: string | null): Promise<number> {
    const sessions = await this.db
      .selectFrom('oidc_payloads')
      .select('uid')
      .where('kind', '=', 'Session')
      .where(sql<string>`payload->>'accountId'`, '=', userId)
      .execute();
    const uids = sessions
      .map((session) => session.uid)
      .filter((uid): uid is string => uid !== null && uid !== keepSessionUid);
    for (const uid of uids) await this.revokeSession(uid);
    // Grants created without a browser session (client credentials never belong to users) are removed too.
    const grants = await this.db
      .selectFrom('oidc_payloads')
      .select('id')
      .where('kind', '=', 'Grant')
      .where(sql<string>`payload->>'accountId'`, '=', userId)
      .execute();
    const keptGrants = keepSessionUid
      ? (
          await this.db
            .selectFrom('oidc_payloads')
            .select('grant_id')
            .where('kind', 'in', ['AccessToken', 'RefreshToken'])
            .where(sql<string>`payload->>'sessionUid'`, '=', keepSessionUid)
            .execute()
        ).map((row) => row.grant_id)
      : [];
    const orphaned = grants.map((grant) => grant.id).filter((id) => !keptGrants.includes(id));
    if (orphaned.length > 0) {
      await this.db.deleteFrom('oidc_payloads').where('grant_id', 'in', orphaned).execute();
      await this.db
        .deleteFrom('oidc_payloads')
        .where('kind', '=', 'Grant')
        .where('id', 'in', orphaned)
        .execute();
    }
    return uids.length;
  }
}
