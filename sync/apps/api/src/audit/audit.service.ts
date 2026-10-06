import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, lt } from 'drizzle-orm';
import { DATABASE, type Database } from '../database/db.js';
import { auditEvents } from '../database/schema.js';
import type { RequestMeta } from '../common/request-meta.js';

/** Security-relevant events, visible to the account owner and retained for forensics. */
export type AuditEventType =
  | 'account_registered'
  | 'email_verified'
  | 'login_succeeded'
  | 'login_failed'
  | 'account_locked'
  | 'mfa_challenge_failed'
  | 'password_changed'
  | 'password_reset_requested'
  | 'password_reset'
  | 'totp_enabled'
  | 'totp_disabled'
  | 'backup_codes_regenerated'
  | 'backup_code_used'
  | 'passkey_added'
  | 'passkey_removed'
  | 'session_revoked'
  | 'refresh_token_reuse'
  | 'external_identity_linked'
  | 'subscription_changed'
  | 'data_export_requested'
  | 'deletion_scheduled'
  | 'deletion_canceled'
  | 'browser_signin'
  | 'sync_data_cleared'
  | 'family_invite_created'
  | 'family_link_created'
  | 'family_link_accepted'
  | 'family_link_removed'
  | 'family_filter_changed';

@Injectable()
export class AuditService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async record(
    type: AuditEventType,
    accountId: string | null,
    meta?: RequestMeta,
    details: Record<string, unknown> = {},
  ): Promise<void> {
    await this.db.insert(auditEvents).values({
      type,
      accountId,
      ip: meta?.ip ?? null,
      userAgent: meta?.userAgent ?? null,
      details,
    });
  }

  async list(accountId: string, limit: number, before?: number) {
    return this.db
      .select({
        id: auditEvents.id,
        type: auditEvents.type,
        ip: auditEvents.ip,
        userAgent: auditEvents.userAgent,
        details: auditEvents.details,
        createdAt: auditEvents.createdAt,
      })
      .from(auditEvents)
      .where(
        before
          ? and(eq(auditEvents.accountId, accountId), lt(auditEvents.id, before))
          : eq(auditEvents.accountId, accountId),
      )
      .orderBy(desc(auditEvents.id))
      .limit(limit);
  }
}
