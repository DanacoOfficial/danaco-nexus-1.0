import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { Errors } from '../common/errors.js';
import type { RequestContext } from '../common/request-context.js';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';
import { SessionRevocationService } from '../oidc/session-revocation.service.js';
import { SecurityLogService } from '../security-log/security-log.service.js';

export interface DeviceSummary {
  id: string;
  userAgent: string;
  ipAddress: string;
  authenticationMethods: string[];
  createdAt: Date;
  lastSeenAt: Date;
  current: boolean;
}

/** Devices are sign-in sessions seen by the provider, enriched with the client address and user agent. */
@Injectable()
export class DevicesService {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    private readonly revocation: SessionRevocationService,
    private readonly securityLog: SecurityLogService,
  ) {}

  /** Records or refreshes the device of a session; returns true when the session is new. */
  async touch(
    userId: string,
    sessionUid: string,
    context: RequestContext,
    methods: string[],
  ): Promise<boolean> {
    const existing = await this.db
      .selectFrom('devices')
      .select('id')
      .where('session_uid', '=', sessionUid)
      .executeTakeFirst();
    if (existing) {
      await this.db
        .updateTable('devices')
        .set({ last_seen_at: new Date(), ip_address: context.ip })
        .where('id', '=', existing.id)
        .execute();
      return false;
    }
    await this.db
      .insertInto('devices')
      .values({
        user_id: userId,
        session_uid: sessionUid,
        user_agent: context.userAgent,
        ip_address: context.ip,
        authentication_methods: methods,
      })
      .onConflict((conflict) => conflict.column('session_uid').doNothing())
      .execute();
    return true;
  }

  async list(userId: string, currentSessionUid: string | null): Promise<DeviceSummary[]> {
    const rows = await this.db
      .selectFrom('devices')
      .selectAll()
      .where('user_id', '=', userId)
      .where('revoked_at', 'is', null)
      .orderBy('last_seen_at', 'desc')
      .execute();
    return rows.map((row) => ({
      id: row.id,
      userAgent: row.user_agent,
      ipAddress: row.ip_address,
      authenticationMethods: row.authentication_methods,
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
      current: row.session_uid === currentSessionUid,
    }));
  }

  async revoke(userId: string, deviceId: string, context: RequestContext): Promise<void> {
    const device = await this.db
      .selectFrom('devices')
      .select(['session_uid'])
      .where('id', '=', deviceId)
      .where('user_id', '=', userId)
      .where('revoked_at', 'is', null)
      .executeTakeFirst();
    if (!device) throw Errors.notFound('The device');
    await this.revocation.revokeSession(device.session_uid);
    await this.securityLog.record('device_revoked', userId, context, { deviceId });
  }
}
