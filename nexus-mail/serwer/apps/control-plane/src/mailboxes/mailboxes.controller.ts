import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Actor, BodySchema, parse, QuerySchema } from '../http.js';
import { AccountCreatedAt, ServiceTokenGuard, Subject, UserTokenGuard } from '../service-auth.js';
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
  constructor(private readonly mailboxes: MailboxesService) {}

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
}

const SelfCreateSchema = z.object({
  localPart: z.string().min(1).max(64),
  domain: z.string().min(3).max(253),
  displayName: z.string().min(1).max(200).optional(),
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
  constructor(private readonly mailboxes: MailboxesService) {}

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
  create(
    @Body() body: unknown,
    @Subject() subject: string,
    @AccountCreatedAt() accountCreatedAt: Date | null,
  ): Promise<MailboxView> {
    return this.mailboxes.createForSelf(
      { ...parse(SelfCreateSchema, body), ownerSubject: subject },
      subject,
      accountCreatedAt,
    );
  }

  @Put(':id/aliases')
  @BodySchema(AliasesSchema)
  aliases(@Param('id') id: string, @Body() body: unknown, @Subject() subject: string): Promise<MailboxView> {
    return this.mailboxes.setAliasesForSelf(id, parse(AliasesSchema, body).aliases, subject);
  }
}

/** Lifecycle calls from Nexus Accounts (ADR-0008): deleting an account removes its mailboxes. */
@ApiExcludeController()
@UseGuards(ServiceTokenGuard)
@Controller('internal/accounts')
export class AccountLifecycleController {
  constructor(private readonly mailboxes: MailboxesService) {}

  @Delete(':subject')
  @HttpCode(204)
  async accountDeleted(@Param('subject') subject: string, @Actor() actor: string): Promise<void> {
    await this.mailboxes.removeAllOf(subject, actor);
  }
}
