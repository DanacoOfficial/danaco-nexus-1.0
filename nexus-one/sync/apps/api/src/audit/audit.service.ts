import { Inject, Injectable } from '@nestjs/common';
import { DATABASE, type Database } from '../database/db.js';
import { auditEvents } from '../database/schema.js';
import type { RequestMeta } from '../common/request-meta.js';

/** Security-relevant events of the browser account, retained for forensics. */
export type AuditEventType =
  | 'account_registered'
  | 'external_identity_linked'
  | 'browser_signin'
  | 'home_backchannel_logout'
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
}
