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
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { z } from 'zod';
import { CaptchaService } from '../captcha/captcha.service.js';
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
  /**
   * Accepted and not verified (ADR-0094): a Turnstile token is good for one verification, and the same token
   * must still be valid when the mailbox is created.
   */
  captchaToken: z.string().min(1).max(4096).optional(),
});
const OwnerQuery = z.object({ owner: z.string().min(1).max(200) });
const CreateMailboxSchema = z.object({
  localPart: z.string().min(1).max(64),
  domain: z.string().min(3).max(253),
  ownerSubject: z.string().min(1).max(200),
  quotaBytes: z.number().int().positive().optional(),
  displayName: z.string().min(1).max(200).optional(),
});
const QuotaSchema = z.object({ quotaBytes: z.number().int().min(0) });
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

  @Put(':id/quota')
  @BodySchema(QuotaSchema)
  quota(@Param('id') id: string, @Body() body: unknown, @Actor() actor: string): Promise<MailboxView> {
    return this.mailboxes.setQuota(id, parse(QuotaSchema, body).quotaBytes, actor);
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

  @Post('maintenance/end-probations')
  @HttpCode(200)
  async endProbations(): Promise<{ released: string[] }> {
    return { released: await this.mailboxes.endProbations() };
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

const SelfCreateSchema = z.object({
  localPart: z.string().min(1).max(64),
  domain: z.string().min(3).max(253),
  displayName: z.string().min(1).max(200).optional(),
  /** Token of the captcha widget; required when the control plane has a captcha key (`GET /v1/me/captcha`). */
  captchaToken: z.string().min(1).max(4096).optional(),
});

/**
 * Self-service mailboxes of the signed-in person (Account Center, ADR-0022). The owner is the
 * token's subject; limits for new and repeated sign-ups are enforced by the service.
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
    private readonly captcha: CaptchaService,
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

  @Get('availability')
  @QuerySchema(AvailabilityQuery)
  availability(@Query() query: unknown): Promise<Availability> {
    const input = parse(AvailabilityQuery, query);
    return this.mailboxes.availability(input.localPart, input.domain);
  }

  @Get()
  list(@Subject() subject: string): Promise<MailboxView[]> {
    return this.mailboxes.listByOwner(subject);
  }

  @Post()
  @BodySchema(SelfCreateSchema)
  async create(
    @Body() body: unknown,
    @Subject() subject: string,
    @Req() request: { ip?: string },
  ): Promise<MailboxView> {
    const { captchaToken, ...input } = parse(SelfCreateSchema, body);
    await this.captcha.require(captchaToken, request.ip);
    return this.mailboxes.createForSelf({ ...input, ownerSubject: subject }, subject);
  }

  @Put(':id/aliases')
  @BodySchema(AliasesSchema)
  aliases(@Param('id') id: string, @Body() body: unknown, @Subject() subject: string): Promise<MailboxView> {
    return this.mailboxes.setAliasesForSelf(id, parse(AliasesSchema, body).aliases, subject);
  }
}
