import { Controller, Headers, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { ForbiddenError, Public } from '@nexus/service-kit';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { HomeLinks } from '../home/home-links.js';
import { SyncService } from './sync.service.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Calls from Nexus Home over the loopback interface; the public gateway answers 404 for
 * `/wewnetrzne/*`. Deleting a Home account deletes its Sync data. Idempotent: an unknown
 * subject or an account without Sync data also gets 204, which Home takes as confirmation.
 */
@ApiExcludeController()
@Public()
@Controller('wewnetrzne')
export class InternalController {
  constructor(
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly links: HomeLinks,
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
    const accountId = await this.links.accountOf(sub);
    if (!accountId) return;
    if (await this.sync.deleteAccountData(accountId)) {
      await this.audit.record('sync_data_cleared', accountId, undefined, {
        reason: 'home_account_deleted',
      });
    }
  }
}
