// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/mailboxes.controller.ts
// Responsibility:   Implements mailboxes.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { z } from 'zod';
import { errorName } from '../problem.js';
import { MailboxExportService } from './export.service.js';
import { Actor, BodySchema, parse, QuerySchema } from '../http.js';
import { ServiceTokenGuard, Subject, UserTokenGuard } from '../service-auth.js';
import { type AccountSyncRun, AccountSyncService } from './account-sync.service.js';
import { type SnoozeRun, SnoozeService } from './snooze.service.js';
import { type Availability, type MailboxView, MailboxesService } from './mailboxes.service.js';

const AvailabilityQuery = z.object({
  localPart: z.string().min(1).max(64),
  domain: z.string().min(3).max(253),
});
const OwnerQuery = z.object({ owner: z.string().min(1).max(200) });
const CreateMailboxSchema = z.object({
  localPart: z.string().min(1).max(64),
  domain: z.string().min(3).max(253),
  ownerSubject: z.string().min(1).max(200),
  displayName: z.string().min(1).max(200).optional(),
});
const FlagSchema = z.object({ enabled: z.boolean() });
const AliasesSchema = z.object({ aliases: z.array(z.string().min(1).max(320)).max(50) });

@ApiTags('mailboxes')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/mailboxes')
export class MailboxesController {
  constructor(
    private readonly mailboxes: MailboxesService,
    private readonly accounts: AccountSyncService,
    private readonly snooze: SnoozeService,
  ) {}

  @Get('availability')
  @QuerySchema(AvailabilityQuery)
  availability(@Query() query: unknown): Promise<Availability> {
    const input = parse(AvailabilityQuery, query);
    return this.mailboxes.availability(input.localPart, input.domain);
  }

  @Get()
  @QuerySchema(OwnerQuery)
  list(@Query() query: unknown): Promise<MailboxView[]> {
    return this.mailboxes.listByOwner(parse(OwnerQuery, query).owner);
  }

  @Post()
  @BodySchema(CreateMailboxSchema)
  create(@Body() body: unknown, @Actor() actor: string): Promise<MailboxView> {
    return this.mailboxes.create(parse(CreateMailboxSchema, body), actor);
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<MailboxView> {
    return this.mailboxes.get(id);
  }

  @Put(':id/suspended')
  @BodySchema(FlagSchema)
  suspended(@Param('id') id: string, @Body() body: unknown, @Actor() actor: string): Promise<MailboxView> {
    return this.mailboxes.setSuspended(id, parse(FlagSchema, body).enabled, actor);
  }

  @Put(':id/legal-hold')
  @BodySchema(FlagSchema)
  legalHold(@Param('id') id: string, @Body() body: unknown, @Actor() actor: string): Promise<MailboxView> {
    return this.mailboxes.setLegalHold(id, parse(FlagSchema, body).enabled, actor);
  }

  @Put(':id/aliases')
  @BodySchema(AliasesSchema)
  aliases(@Param('id') id: string, @Body() body: unknown, @Actor() actor: string): Promise<MailboxView> {
    return this.mailboxes.setAliases(id, parse(AliasesSchema, body).aliases, actor);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string, @Actor() actor: string): Promise<void> {
    return this.mailboxes.remove(id, actor);
  }

  /** Periodic job (every minute): returns snoozed messages whose time has passed to the Inbox. */
  @Post('maintenance/wake-snoozed')
  @HttpCode(200)
  wakeSnoozed(): Promise<SnoozeRun> {
    return this.snooze.wake();
  }

  /** Periodic job: removes the mailboxes of accounts Nexus Home no longer knows. */
  @Post('maintenance/sync-accounts')
  @HttpCode(200)
  syncAccounts(): Promise<AccountSyncRun> {
    return this.accounts.run();
  }
}

/**
 * Mailboxes of the signed-in person (Account Center, ADR-0022). The owner is the token's subject. A person does
 * not create the personal mailbox here: Nexus Home does it with the account (ADR-0100).
 */
@ApiTags('me')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/mailboxes')
export class MyMailboxesController {
  private readonly logger = new Logger(MyMailboxesController.name);

  constructor(
    private readonly mailboxes: MailboxesService,
    private readonly exports: MailboxExportService,
  ) {}

  /** The whole mailbox as an mbox file (mboxrd), oldest message first; the owner only. */
  @Get(':id/export')
  @ApiProduces('application/mbox')
  async export(
    @Param('id') id: string,
    @Subject() subject: string,
    @Res() response: Response,
  ): Promise<void> {
    const exported = await this.exports.open(id, subject);
    response.status(200).set({
      'content-type': 'application/mbox',
      'content-disposition': `attachment; filename="${exported.filename}"`,
      'cache-control': 'no-store',
    });
    // Once the download has started a failure can only cut it short; the file would otherwise look complete.
    await pipeline(Readable.from(exported.chunks()), response).catch((error: unknown) => {
      this.logger.error({ event: 'mailbox-export-aborted', error: errorName(error) });
      response.destroy();
    });
  }

  @Get()
  list(@Subject() subject: string): Promise<MailboxView[]> {
    return this.mailboxes.listByOwner(subject);
  }

  @Put(':id/aliases')
  @BodySchema(AliasesSchema)
  aliases(@Param('id') id: string, @Body() body: unknown, @Subject() subject: string): Promise<MailboxView> {
    return this.mailboxes.setAliasesForSelf(id, parse(AliasesSchema, body).aliases, subject);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
