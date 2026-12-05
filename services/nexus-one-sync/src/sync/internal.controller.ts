// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/sync/internal.controller.ts
// Responsibility:   Implements internal.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { ForbiddenError, Public, UnauthorizedError, ZodValidationPipe } from '@nexus/service-kit';
import type { FastifyReply } from 'fastify';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AccountErasureService } from '../accounts/account-erasure.service.js';
import { AuditService } from '../audit/audit.service.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { HomeLinks } from '../home/home-links.js';
import { accountEventSchema, type AccountEvent } from './account-events.js';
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

  /** Comparing digests keeps the comparison constant-time regardless of the header length. */
  private secretMatches(secret: string | undefined, expected: string | undefined): boolean {
    return !!expected && !!secret && timingSafeEqual(digest(secret), digest(expected));
  }

  private requireSecret(secret: string | undefined): void {
    if (!this.secretMatches(secret, this.config.DANACO_NEXUS_1_ONE_SYNC_SECRET)) {
      throw new ForbiddenError('forbidden', 'Invalid internal call secret');
    }
  }

  /**
   * Account events of Nexus Home (accounts contract, `przyjmijZdarzenieKonta`; header `X-Nexus-Sekret`,
   * its own secret `ZDARZENIA_KONTA_SEKRET`). `konto_usuniete` erases the account at once (204,
   * also when repeated); `dane_ponad_plan_do_usuniecia` is delivered and does nothing: no Sync data needs
   * a paid plan (ADR-0071). Home retries every answer other than 200, 202 and 204.
   */
  @Post('zdarzenia-konta')
  @HttpCode(200)
  async accountEvent(
    @Headers('x-nexus-sekret') secret: string | undefined,
    @Body() body: unknown,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<{ wykonano: boolean } | undefined> {
    // Its own secret (Home's file sekrety/zdarzenia-sync), not the one of the other internal calls.
    if (!this.secretMatches(secret, this.config.ZDARZENIA_KONTA_SEKRET)) {
      throw new UnauthorizedError('unauthorized', 'Invalid internal call secret');
    }
    // Validated after the secret, so an unauthenticated caller learns nothing about the shape.
    const event: AccountEvent = new ZodValidationPipe(accountEventSchema).transform(body);
    if (event.zdarzenie === 'konto_usuniete') {
      await this.erasure.erase(event.sub);
      void reply.status(204);
      return undefined;
    }
    return { wykonano: false };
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
