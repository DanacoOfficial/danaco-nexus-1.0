import { Controller, Headers, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { ForbiddenError, Public } from '@nexus/service-kit';
import { and, eq, sql } from 'drizzle-orm';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { externalIdentities } from '../database/schema.js';
import { NEXUS_PROVIDER } from '../oauth/oauth.service.js';
import { SyncService } from './sync.service.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Calls from Danaco Nexus over the loopback interface; the public gateway answers 404 for
 * `/wewnetrzne/*`. Deleting a Nexus account deletes its Sync data. Idempotent: an unknown
 * subject or an account without Sync data also gets 204, which Nexus takes as confirmation.
 */
@ApiExcludeController()
@Public()
@Controller('wewnetrzne')
export class InternalController {
  constructor(
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    @Inject(DATABASE) private readonly db: Database,
    private readonly sync: SyncService,
    private readonly audit: AuditService,
  ) {}

  @Post('konta/:sub/usun')
  @HttpCode(204)
  async deleteAccountData(
    @Param('sub', new ParseUUIDPipe()) sub: string,
    @Headers('x-nexus-one-sekret') secret: string | undefined,
  ): Promise<void> {
    const expected = this.config.NEXUS_ONE_SYNC_SEKRET;
    // Comparing digests keeps the comparison constant-time regardless of the header length.
    if (!expected || !secret || !timingSafeEqual(digest(secret), digest(expected))) {
      throw new ForbiddenError('forbidden', 'Invalid internal call secret');
    }
    const [link] = await this.db
      .select({ accountId: externalIdentities.accountId })
      .from(externalIdentities)
      .where(
        and(
          eq(externalIdentities.provider, NEXUS_PROVIDER),
          eq(sql`lower(${externalIdentities.subject})`, sub.toLowerCase()),
        ),
      );
    if (!link) return;
    if (await this.sync.deleteAccountData(link.accountId)) {
      await this.audit.record('sync_data_cleared', link.accountId, undefined, {
        reason: 'nexus_account_deleted',
      });
    }
  }
}
