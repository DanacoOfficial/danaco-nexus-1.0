import { Inject, Injectable } from '@nestjs/common';
import { randomToken, REVOKED_SESSION_PREFIX, sha256, UnauthorizedError } from '@nexus/service-kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { Clock } from '../common/clock.js';
import { uuidv7 } from '../common/ids.js';
import type { RequestMeta } from '../common/request-meta.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { refreshTokens, sessions, subscriptions } from '../database/schema.js';
import { AuditService } from '../audit/audit.service.js';
import { SigningKeysService } from '../keys/signing-keys.service.js';

export const VALKEY = Symbol('VALKEY');

export const ACCESS_TOKEN_TTL_SECONDS = 600;
const DAY = 24 * 60 * 60 * 1000;
export const SESSION_IDLE_MS = 30 * DAY;
export const SESSION_ABSOLUTE_MS = 180 * DAY;

export type Audience = 'account' | 'sync' | 'cloud' | 'assistant';

/** OAuth scopes → token audiences (ADR-0019). */
export const SCOPE_AUDIENCES: Record<string, Audience> = {
  'https://www.googleapis.com/auth/chromesync': 'sync',
  'nexus.sync': 'sync',
  'nexus.cloud': 'cloud',
  'nexus.assistant': 'assistant',
  'nexus.account': 'account',
};

export interface SessionTokens {
  sessionId: string;
  refreshToken: string;
}

export interface IssuedAccessToken {
  accessToken: string;
  expiresIn: number;
}

@Injectable()
export class TokensService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(VALKEY) private readonly valkey: Redis,
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly keys: SigningKeysService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  get issuer(): string {
    return this.config.PUBLIC_ORIGIN;
  }

  async createSession(
    accountId: string,
    clientId: string,
    amr: string[],
    meta: RequestMeta,
    deviceId: string | null = null,
  ): Promise<SessionTokens> {
    const now = this.clock.now().getTime();
    const sessionId = uuidv7(now);
    const refreshToken = randomToken();
    await this.db.transaction(async (tx) => {
      await tx.insert(sessions).values({
        id: sessionId,
        accountId,
        deviceId,
        clientId,
        amr,
        ip: meta.ip,
        userAgent: meta.userAgent,
        idleExpiresAt: new Date(now + SESSION_IDLE_MS),
        absoluteExpiresAt: new Date(now + SESSION_ABSOLUTE_MS),
      });
      await tx
        .insert(refreshTokens)
        .values({
          id: uuidv7(now),
          sessionId,
          familyId: uuidv7(now),
          tokenHash: sha256(refreshToken),
        });
    });
    return { sessionId, refreshToken };
  }

  async issueAccessToken(
    accountId: string,
    sessionId: string,
    audience: Audience,
    scopes: string[],
    amr: string[],
  ): Promise<IssuedAccessToken> {
    const [subscription] = await this.db
      .select({ plan: subscriptions.plan })
      .from(subscriptions)
      .where(eq(subscriptions.accountId, accountId));
    const accessToken = await this.keys.sign(
      {
        sub: accountId,
        sid: sessionId,
        scope: scopes.join(' '),
        amr,
        plan: subscription?.plan ?? 'free',
        region: this.config.NEXUS_REGION,
      },
      this.issuer,
      audience,
      ACCESS_TOKEN_TTL_SECONDS,
    );
    return { accessToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
  }

  /**
   * Exchanges a refresh token. With `rotate`, the presented token is consumed and a new one is
   * returned; presenting a consumed token again means it was stolen — the whole family and its
   * session are revoked. The browser client keeps one refresh token (Chromium does not store a
   * rotated token), so for it `rotate` is false and theft is contained by session revocation.
   */
  async exchangeRefreshToken(
    refreshToken: string,
    rotate: boolean,
    meta: RequestMeta,
  ): Promise<{
    accountId: string;
    sessionId: string;
    amr: string[];
    clientId: string;
    refreshToken?: string;
  }> {
    const now = this.clock.now();
    const [row] = await this.db
      .select({ token: refreshTokens, session: sessions })
      .from(refreshTokens)
      .innerJoin(sessions, eq(sessions.id, refreshTokens.sessionId))
      .where(eq(refreshTokens.tokenHash, sha256(refreshToken)));
    if (!row) throw new UnauthorizedError('invalid_grant', 'Unknown refresh token');
    const { token, session } = row;
    if (token.revokedAt || (rotate && token.usedAt)) {
      await this.revokeFamily(token.familyId, session.id);
      await this.audit.record('refresh_token_reuse', session.accountId, meta, {
        sessionId: session.id,
      });
      throw new UnauthorizedError('invalid_grant', 'Refresh token was already used');
    }
    if (session.revokedAt || session.idleExpiresAt <= now || session.absoluteExpiresAt <= now) {
      throw new UnauthorizedError('invalid_grant', 'Session expired');
    }
    const idleExpiresAt = new Date(
      Math.min(now.getTime() + SESSION_IDLE_MS, session.absoluteExpiresAt.getTime()),
    );
    let next: string | undefined;
    await this.db.transaction(async (tx) => {
      await tx
        .update(sessions)
        .set({ lastUsedAt: now, idleExpiresAt, ip: meta.ip, userAgent: meta.userAgent })
        .where(eq(sessions.id, session.id));
      if (rotate) {
        const consumed = await tx
          .update(refreshTokens)
          .set({ usedAt: now })
          .where(and(eq(refreshTokens.id, token.id), isNull(refreshTokens.usedAt)))
          .returning({ id: refreshTokens.id });
        // A concurrent exchange won the race: treat as reuse.
        if (consumed.length === 0)
          throw new UnauthorizedError('invalid_grant', 'Refresh token was already used');
        next = randomToken();
        await tx
          .insert(refreshTokens)
          .values({
            id: uuidv7(now.getTime()),
            sessionId: session.id,
            familyId: token.familyId,
            tokenHash: sha256(next),
          });
      }
    });
    return {
      accountId: session.accountId,
      sessionId: session.id,
      amr: session.amr,
      clientId: session.clientId,
      ...(next ? { refreshToken: next } : {}),
    };
  }

  private async revokeFamily(familyId: string, sessionId: string): Promise<void> {
    const now = this.clock.now();
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
    await this.revokeSession(sessionId);
  }

  /** Revokes a session: refresh tokens stop working at once, access tokens via the Valkey deny-list. */
  async revokeSession(sessionId: string): Promise<void> {
    const now = this.clock.now();
    await this.db
      .update(sessions)
      .set({ revokedAt: now })
      .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.sessionId, sessionId), isNull(refreshTokens.revokedAt)));
    await this.valkey.set(
      `${REVOKED_SESSION_PREFIX}${sessionId}`,
      '1',
      'EX',
      ACCESS_TOKEN_TTL_SECONDS + 60,
    );
  }

  async revokeAllSessions(accountId: string, exceptSessionId?: string): Promise<number> {
    const active = await this.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.accountId, accountId), isNull(sessions.revokedAt)));
    const targets = active.filter((s) => s.id !== exceptSessionId);
    for (const session of targets) await this.revokeSession(session.id);
    return targets.length;
  }

  async revokeRefreshToken(refreshToken: string): Promise<void> {
    const [row] = await this.db
      .select({ sessionId: refreshTokens.sessionId })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(refreshToken)));
    if (row) await this.revokeSession(row.sessionId);
  }
}
