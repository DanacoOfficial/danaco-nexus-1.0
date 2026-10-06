import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '@nexus/service-kit';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import { Clock } from '../common/clock.js';
import type { RequestMeta } from '../common/request-meta.js';
import { DATABASE, type Database } from '../database/db.js';
import { devices, sessions } from '../database/schema.js';
import { TokensService } from '../tokens/tokens.service.js';

@Injectable()
export class SessionsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly tokens: TokensService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(accountId: string, currentSessionId: string) {
    const now = this.clock.now();
    const rows = await this.db
      .select({ session: sessions, deviceName: devices.name, platform: devices.platform })
      .from(sessions)
      .leftJoin(devices, eq(devices.id, sessions.deviceId))
      .where(
        and(
          eq(sessions.accountId, accountId),
          isNull(sessions.revokedAt),
          gt(sessions.idleExpiresAt, now),
        ),
      )
      .orderBy(desc(sessions.lastUsedAt));
    return rows.map(({ session, deviceName, platform }) => ({
      id: session.id,
      current: session.id === currentSessionId,
      clientId: session.clientId,
      amr: session.amr,
      ip: session.ip,
      userAgent: session.userAgent,
      device: deviceName ? { name: deviceName, platform } : null,
      createdAt: session.createdAt.toISOString(),
      lastUsedAt: session.lastUsedAt.toISOString(),
    }));
  }

  async revoke(accountId: string, sessionId: string, meta: RequestMeta): Promise<void> {
    const [row] = await this.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.accountId, accountId)));
    if (!row) throw new NotFoundError('Session');
    await this.tokens.revokeSession(sessionId);
    await this.audit.record('session_revoked', accountId, meta, { sessionId });
  }

  async revokeOthers(
    accountId: string,
    currentSessionId: string,
    meta: RequestMeta,
  ): Promise<number> {
    const count = await this.tokens.revokeAllSessions(accountId, currentSessionId);
    await this.audit.record('session_revoked', accountId, meta, { others: count });
    return count;
  }

  async listDevices(accountId: string) {
    const rows = await this.db
      .select()
      .from(devices)
      .where(and(eq(devices.accountId, accountId), isNull(devices.revokedAt)))
      .orderBy(desc(devices.lastSeenAt));
    return rows.map((d) => ({
      id: d.id,
      name: d.name,
      platform: d.platform,
      clientVersion: d.clientVersion,
      lastSeenAt: d.lastSeenAt.toISOString(),
      createdAt: d.createdAt.toISOString(),
    }));
  }

  /** Removing a device signs out its sessions (and so its sync). */
  async removeDevice(accountId: string, deviceId: string, meta: RequestMeta): Promise<void> {
    const [device] = await this.db
      .update(devices)
      .set({ revokedAt: this.clock.now() })
      .where(
        and(eq(devices.id, deviceId), eq(devices.accountId, accountId), isNull(devices.revokedAt)),
      )
      .returning({ id: devices.id });
    if (!device) throw new NotFoundError('Device');
    const deviceSessions = await this.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.deviceId, deviceId), isNull(sessions.revokedAt)));
    for (const session of deviceSessions) await this.tokens.revokeSession(session.id);
    await this.audit.record('session_revoked', accountId, meta, { deviceId });
  }
}
