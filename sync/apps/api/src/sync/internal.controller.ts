import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { ForbiddenError, Public } from '@nexus/service-kit';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AccountErasureService } from '../accounts/account-erasure.service.js';
import { AuditService } from '../audit/audit.service.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { HomeLinks } from '../home/home-links.js';
import { SyncService } from './sync.service.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Calls from Nexus Home over the loopback interface (the gateway answers 404 for `/wewnetrzne/*`):
 * deleting a Home account erases its Nexus One account with all data at once, and the account panel reads and clears the Sync
 * data of the signed-in person. An unknown subject gets the answer of an account without data.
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
    private readonly erasure: AccountErasureService,
  ) {}

  private requireSecret(secret: string | undefined): void {
    const expected = this.config.NEXUS_ONE_SYNC_SEKRET;
    // Comparing digests keeps the comparison constant-time regardless of the header length.
    if (!expected || !secret || !timingSafeEqual(digest(secret), digest(expected))) {
      throw new ForbiddenError('forbidden', 'Invalid internal call secret');
    }
  }

  @Post('konta/:sub/usun')
  @HttpCode(204)
  async deleteAccountData(
    @Param('sub', new ParseUUIDPipe()) sub: string,
    @Headers('x-nexus-one-sekret') secret: string | undefined,
  ): Promise<void> {
    this.requireSecret(secret);
    // The account and everything that belongs to it, the audit log included; no grace period.
    await this.erasure.erase(sub);
  }

  /** Item counts per data type and the browsers registered with Sync, for the Home account panel. */
  @Get('konta/:sub/sync')
  async syncOverview(
    @Param('sub', new ParseUUIDPipe()) sub: string,
    @Headers('x-nexus-one-sekret') secret: string | undefined,
  ) {
    this.requireSecret(secret);
    const accountId = await this.links.accountOf(sub);
    if (!accountId) return { types: [], devices: [] };
    const [types, devices] = await Promise.all([
      this.sync.status(accountId),
      this.sync.syncDevices(accountId),
    ]);
    return {
      types,
      devices: devices.map((device) => ({
        id: device.id,
        name: device.name,
        platform: device.platform,
        clientVersion: device.clientVersion,
        lastSeenAt: device.lastSeenAt.toISOString(),
      })),
    };
  }

  /** Clears the synchronized data on request from the person; browsers upload their local data again. */
  @Delete('konta/:sub/sync')
  @HttpCode(204)
  async clearSyncData(
    @Param('sub', new ParseUUIDPipe()) sub: string,
    @Headers('x-nexus-one-sekret') secret: string | undefined,
  ): Promise<void> {
    this.requireSecret(secret);
    const accountId = await this.links.accountOf(sub);
    if (!accountId) return;
    await this.sync.clearAccount(accountId);
    await this.audit.record('sync_data_cleared', accountId, undefined, { reason: 'home_panel' });
  }
}
