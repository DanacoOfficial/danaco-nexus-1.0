import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { RequestContext } from '../common/request-context.js';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';

export type SecurityEventType =
  | 'registration'
  | 'email_verified'
  | 'login_success'
  | 'login_failure'
  | 'account_locked'
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'mfa_failure'
  | 'backup_code_used'
  | 'backup_codes_regenerated'
  | 'passkey_added'
  | 'passkey_removed'
  | 'password_changed'
  | 'password_reset_requested'
  | 'password_reset_completed'
  | 'email_change_requested'
  | 'email_changed'
  | 'device_revoked'
  | 'refresh_token_reuse'
  | 'data_exported'
  | 'deletion_scheduled'
  | 'deletion_cancelled'
  | 'account_deleted'
  | 'federated_login'
  | 'account_disabled'
  | 'account_enabled'
  | 'mail_address_changed';

export interface SecurityEvent {
  id: string;
  type: string;
  ipAddress: string | null;
  userAgent: string | null;
  details: Record<string, unknown>;
  createdAt: Date;
}

/**
 * Append-only security journal shown to users ("recent activity") and administrators. Details never
 * contain secrets, message content or passwords — only identifiers and outcomes.
 */
@Injectable()
export class SecurityLogService {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async record(
    type: SecurityEventType,
    userId: string | null,
    context: RequestContext | null,
    details: Record<string, unknown> = {},
  ): Promise<void> {
    await this.db
      .insertInto('security_events')
      .values({
        type,
        user_id: userId,
        ip_address: context?.ip ?? null,
        user_agent: context?.userAgent ?? null,
        details: JSON.stringify(details),
      })
      .execute();
  }

  async forUser(userId: string, limit = 50): Promise<SecurityEvent[]> {
    const rows = await this.db
      .selectFrom('security_events')
      .selectAll()
      .where('user_id', '=', userId)
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .limit(Math.min(Math.max(limit, 1), 500))
      .execute();
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      details: row.details,
      createdAt: row.created_at,
    }));
  }
}
