import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { SQL_POOL, type SqlPool } from './database/database.js';
import { ControlPlaneStore } from './database/store.js';
import { Actor, BodySchema, parse, QuerySchema } from './http.js';
import { type QuarantineListing, QuarantineService } from './quarantine.service.js';
import { type RetentionRun, RetentionService } from './retention.service.js';
import { ServiceTokenGuard } from './service-auth.js';

const OrganizationSchema = z.object({ name: z.string().trim().min(1).max(200) });
const QuarantineQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) });
const MessageIdSchema = z.string().min(1).max(200);
const RetentionSchema = z.object({ retentionDays: z.number().int().min(1).max(3650).nullable() });

/**
 * Organizations are mastered in Nexus Accounts; the control plane keeps a replica for its domain,
 * retention and legal-hold records. `PUT` creates or renames it and is safe to repeat.
 */
@ApiTags('organizations')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/organizations')
export class OrganizationsController {
  constructor(
    @Inject(SQL_POOL) private readonly db: SqlPool,
    private readonly store: ControlPlaneStore,
    private readonly retention: RetentionService,
    private readonly quarantine: QuarantineService,
  ) {}

  @Put(':id')
  @HttpCode(204)
  @BodySchema(OrganizationSchema)
  async upsert(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Actor() actor: string,
  ): Promise<void> {
    const { name } = parse(OrganizationSchema, body);
    await this.db.query(
      'INSERT INTO organizations (id, name) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name',
      [id, name],
    );
    await this.store.audit({ actor, action: 'organization.upsert', target: id, details: { name } });
  }

  /** Mail retention in days; `null` keeps mail without a time limit. */
  @Get(':id/retention')
  getRetention(@Param('id', ParseUUIDPipe) id: string): Promise<{ retentionDays: number | null }> {
    return this.retention.get(id);
  }

  @Put(':id/retention')
  @BodySchema(RetentionSchema)
  setRetention(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Actor() actor: string,
  ): Promise<{ retentionDays: number | null }> {
    return this.retention.set(id, parse(RetentionSchema, body).retentionDays, actor);
  }

  /** Periodic job: destroys messages past the retention period, skipping mailboxes under legal hold. */
  @Post('maintenance/apply-retention')
  @HttpCode(200)
  applyRetention(): Promise<RetentionRun> {
    return this.retention.apply();
  }

  /** Headers of quarantined (Junk) messages in the organization's mailboxes; never their content. */
  @Get(':id/quarantine')
  @QuerySchema(QuarantineQuerySchema)
  listQuarantine(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: unknown,
    @Actor() actor: string,
  ): Promise<QuarantineListing> {
    return this.quarantine.list(id, parse(QuarantineQuerySchema, query).limit, actor);
  }

  /** Moves the message to the Inbox and marks it as not junk. */
  @Post(':id/quarantine/:mailboxId/:emailId/release')
  @HttpCode(204)
  releaseQuarantined(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mailboxId') mailboxId: string,
    @Param('emailId') emailId: string,
    @Actor() actor: string,
  ): Promise<void> {
    return this.quarantine.release(
      id,
      parse(MessageIdSchema, mailboxId),
      parse(MessageIdSchema, emailId),
      actor,
    );
  }

  /** Deletes the message; refused with 409 for a mailbox under legal hold. */
  @Delete(':id/quarantine/:mailboxId/:emailId')
  @HttpCode(204)
  deleteQuarantined(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mailboxId') mailboxId: string,
    @Param('emailId') emailId: string,
    @Actor() actor: string,
  ): Promise<void> {
    return this.quarantine.destroy(
      id,
      parse(MessageIdSchema, mailboxId),
      parse(MessageIdSchema, emailId),
      actor,
    );
  }
}
