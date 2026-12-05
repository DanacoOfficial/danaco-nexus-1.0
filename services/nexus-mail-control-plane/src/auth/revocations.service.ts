// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/auth/revocations.service.ts
// Responsibility:   Implements revocations.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { inTransaction, SQL_POOL, type SqlPool } from '../database/database.js';
import { DomainProblem } from '../problem.js';
import { PushStore } from '../push/push.store.js';
import { CLOCK, type Clock, LOGOUT_TOKEN_VERIFIER, type LogoutTokenVerifier } from '../tokens.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const REMEMBER_MS = 2 * DAY_MS;

/**
 * Back-channel logout of Nexus Home (OpenID Connect Back-Channel Logout 1.0): mail tokens issued to the
 * account before the logout stop being accepted; later ones are not affected. A token that names only a
 * session (`sid`) ends that session alone: the mail tokens issued for it are refused, other sessions are not.
 */
@Injectable()
export class RevocationsService {
  constructor(
    @Inject(SQL_POOL) private readonly db: SqlPool,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(LOGOUT_TOKEN_VERIFIER) private readonly verify: LogoutTokenVerifier,
    private readonly push: PushStore,
  ) {}

  /** Processes a logout token once; a repeated delivery is acknowledged without effect. */
  async handle(logoutToken: string): Promise<void> {
    const claims = await this.verify(logoutToken);
    if (!claims) throw new DomainProblem(400, 'invalid-logout-token', 'The logout token is not valid');
    const now = this.clock();
    await this.db.query('DELETE FROM logout_tokens WHERE seen_at < $1', [
      new Date(now.getTime() - REMEMBER_MS),
    ]);
    await this.db.query('DELETE FROM revoked_sessions WHERE revoked_at < $1', [
      new Date(now.getTime() - REMEMBER_MS),
    ]);
    await inTransaction(this.db, async (client) => {
      // A token already seen is answered without effect. The look-up comes first because pg-mem of the unit tests
      // returns the row of `ON CONFLICT DO NOTHING RETURNING` also on a conflict; in PostgreSQL the insert below
      // still decides between two deliveries of the same token at once.
      const seen = await client.query('SELECT jti FROM logout_tokens WHERE jti = $1', [claims.jti]);
      if (seen.rows.length > 0) return;
      const first = await client.query(
        'INSERT INTO logout_tokens (jti, seen_at) VALUES ($1, $2) ON CONFLICT (jti) DO NOTHING RETURNING jti',
        [claims.jti, now],
      );
      if (first.rows.length === 0) return;
      if (claims.sessionId !== null) {
        // A token that names a session ends that session alone, whether or not it also names the account
        // (OpenID Connect Back-Channel Logout 1.0, §2.4): mail tokens issued for the `sid` stop being accepted,
        // other sessions stay, and so do the account's other devices.
        await client.query(
          `INSERT INTO revoked_sessions (session_id, revoked_at) VALUES ($1, $2)
           ON CONFLICT (session_id) DO NOTHING`,
          [claims.sessionId, now],
        );
        await this.push.removeOfSession(claims.sessionId, client);
        return;
      }
      if (claims.subject === null) return;
      await this.push.removeOfSubjectUntil(claims.subject, claims.issuedAt, client);
      const current = await client.query<{ revoked_at: Date | string }>(
        'SELECT revoked_at FROM session_revocations WHERE subject = $1',
        [claims.subject],
      );
      const revoked = current.rows[0]?.revoked_at;
      if (revoked !== undefined && new Date(revoked) >= claims.issuedAt) return;
      await client.query(
        `INSERT INTO session_revocations (subject, revoked_at) VALUES ($1, $2)
         ON CONFLICT (subject) DO UPDATE SET revoked_at = EXCLUDED.revoked_at`,
        [claims.subject, claims.issuedAt],
      );
    });
  }

  async revokedAt(subject: string): Promise<Date | null> {
    const { rows } = await this.db.query<{ revoked_at: Date | string }>(
      'SELECT revoked_at FROM session_revocations WHERE subject = $1',
      [subject],
    );
    const value = rows[0]?.revoked_at;
    return value === undefined ? null : new Date(value);
  }

  /** Whether the Home session with this `sid` ended; the entry is kept longer than any token lives. */
  async isSessionRevoked(sessionId: string): Promise<boolean> {
    const { rows } = await this.db.query('SELECT 1 AS seen FROM revoked_sessions WHERE session_id = $1', [
      sessionId,
    ]);
    return rows.length > 0;
  }

  /** Whether a mail token issued at `issuedAt` to the account was revoked by a later logout. */
  async isRevoked(subject: string, issuedAt: Date): Promise<boolean> {
    const revoked = await this.revokedAt(subject);
    return revoked !== null && issuedAt < revoked;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
