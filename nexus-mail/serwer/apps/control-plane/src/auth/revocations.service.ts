import { Inject, Injectable } from '@nestjs/common';
import { SQL_POOL, type SqlPool } from '../database/database.js';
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
    const known = await this.db.query('SELECT 1 AS seen FROM logout_tokens WHERE jti = $1', [claims.jti]);
    if (known.rows.length > 0) return;
    await this.db.query('INSERT INTO logout_tokens (jti, seen_at) VALUES ($1, $2)', [claims.jti, now]);
    if (claims.sessionId !== null) {
      // One session ended: mail tokens issued for that `sid` stop being accepted, other sessions stay.
      await this.db.query(
        `INSERT INTO revoked_sessions (session_id, revoked_at) VALUES ($1, $2)
         ON CONFLICT (session_id) DO NOTHING`,
        [claims.sessionId, now],
      );
      // Notifications of a session that ended stop with it.
      await this.push.removeOfSession(claims.sessionId);
    }
    if (claims.subject === null) return;
    await this.push.removeOfSubjectUntil(claims.subject, claims.issuedAt);
    const current = await this.revokedAt(claims.subject);
    if (current && current >= claims.issuedAt) return;
    await this.db.query(
      `INSERT INTO session_revocations (subject, revoked_at) VALUES ($1, $2)
       ON CONFLICT (subject) DO UPDATE SET revoked_at = EXCLUDED.revoked_at`,
      [claims.subject, claims.issuedAt],
    );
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
