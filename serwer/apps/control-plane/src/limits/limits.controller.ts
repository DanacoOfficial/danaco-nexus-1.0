import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { SendingLimits } from '../database/store.js';
import { Actor, BodySchema, parse } from '../http.js';
import { ServiceTokenGuard } from '../service-auth.js';
import { LimitsService } from './limits.service.js';

const LimitsSchema = z.object({
  dailyRecipients: z.number().int().min(1).max(1_000_000).nullable(),
  maxMessageBytes: z.number().int().min(1024).max(2_147_483_647).nullable(),
  maxRecipients: z.number().int().min(1).max(1000).nullable(),
});
const MailboxIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/** Sending limits of organizations and mailboxes; a `null` limit keeps the platform default. */
@ApiTags('limits')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1')
export class LimitsController {
  constructor(private readonly limits: LimitsService) {}

  @Get('organizations/:id/limits')
  organization(@Param('id', ParseUUIDPipe) id: string): Promise<SendingLimits> {
    return this.limits.organization(id);
  }

  @Put('organizations/:id/limits')
  @BodySchema(LimitsSchema)
  setOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Actor() actor: string,
  ): Promise<SendingLimits> {
    return this.limits.setOrganization(id, parse(LimitsSchema, body), actor);
  }

  @Get('mailboxes/:id/limits')
  mailbox(@Param('id') id: string): Promise<SendingLimits> {
    return this.limits.mailbox(parse(MailboxIdSchema, id));
  }

  @Put('mailboxes/:id/limits')
  @BodySchema(LimitsSchema)
  setMailbox(@Param('id') id: string, @Body() body: unknown, @Actor() actor: string): Promise<SendingLimits> {
    return this.limits.setMailbox(parse(MailboxIdSchema, id), parse(LimitsSchema, body), actor);
  }

  /** Periodic job and operator action: pushes every stored limit to the mail server again. */
  @Post('limits/apply')
  @HttpCode(200)
  apply(): Promise<{ rules: number }> {
    return this.limits.apply();
  }
}
