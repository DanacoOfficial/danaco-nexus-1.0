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
import { AssistantPolicyBodySchema } from './assistant-policy/assistant-policy.controller.js';
import { AssistantPolicyService } from './assistant-policy/assistant-policy.service.js';
import { SQL_POOL, type SqlPool } from './database/database.js';
import { ControlPlaneStore } from './database/store.js';
import { Actor, BodySchema, parse, QuerySchema } from './http.js';
import { type QuarantineListing, QuarantineService } from './quarantine.service.js';
import { type RetentionRun, RetentionService } from './retention.service.js';
import { ServiceTokenGuard } from './service-auth.js';
import { type SharedMailboxView, SharedMailboxesService } from './shared-mailboxes.service.js';

const OrganizationSchema = z.object({ name: z.string().trim().min(1).max(200) });
const QuarantineQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) });
const MessageIdSchema = z.string().min(1).max(200);
const RetentionSchema = z.object({ retentionDays: z.number().int().min(1).max(3650).nullable() });
const CreateSharedSchema = z.object({
  localPart: z.string().min(1).max(64),
  domain: z.string().min(3).max(253),
  displayName: z.string().min(1).max(200).optional(),
});
const GrantSchema = z.object({
  address: z.string().min(3).max(320),
  rights: z.enum(['read', 'read-send']),
});

/**
 * Organizations of Nexus Mail (customers with their own domains) are kept here with their domain,
 * retention and legal-hold records. `PUT` creates or renames one and is safe to repeat; members are
 * the Nexus Home accounts owning mailboxes in the organization's domains.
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
    private readonly shared: SharedMailboxesService,
    private readonly assistantPolicy: AssistantPolicyService,
  ) {}

  @Get()
  list(): Promise<{ id: string; name: string }[]> {
    return this.store.organizations();
  }

  @Get(':id/members')
  async members(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ subject: string; mailboxes: { id: string; address: string }[] }[]> {
    const members = new Map<string, { id: string; address: string }[]>();
    for (const row of await this.store.organizationMailboxes(id)) {
      if (row.kind !== 'user' || !row.ownerSubject) continue;
      members.set(row.ownerSubject, [
        ...(members.get(row.ownerSubject) ?? []),
        { id: row.id, address: row.address },
      ]);
    }
    return [...members].map(([subject, mailboxes]) => ({ subject, mailboxes }));
  }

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

  /** Whether the organization's members may use only the local assistant model. */
  @Get(':id/assistant-policy')
  getAssistantPolicy(@Param('id', ParseUUIDPipe) id: string): Promise<{ localOnly: boolean }> {
    return this.assistantPolicy.organization(id);
  }

  @Put(':id/assistant-policy')
  @BodySchema(AssistantPolicyBodySchema)
  setAssistantPolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Actor() actor: string,
  ): Promise<{ localOnly: boolean }> {
    return this.assistantPolicy.setOrganization(id, parse(AssistantPolicyBodySchema, body).localOnly, actor);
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

  /** Shared mailboxes in the organization's domains with the users who may use them (ADR-0030). */
  @Get(':id/shared-mailboxes')
  listShared(@Param('id', ParseUUIDPipe) id: string): Promise<SharedMailboxView[]> {
    return this.shared.list(id);
  }

  /** Creates a shared mailbox in a verified domain of the organization. */
  @Post(':id/shared-mailboxes')
  @BodySchema(CreateSharedSchema)
  createShared(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Actor() actor: string,
  ): Promise<SharedMailboxView> {
    return this.shared.create(id, parse(CreateSharedSchema, body), actor);
  }

  /** Refused with 409 under legal hold; the address stays reserved for the grace period. */
  @Delete(':id/shared-mailboxes/:mailboxId')
  @HttpCode(204)
  deleteShared(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mailboxId') mailboxId: string,
    @Actor() actor: string,
  ): Promise<void> {
    return this.shared.remove(id, parse(MessageIdSchema, mailboxId), actor);
  }

  /** Gives a user mailbox of the organization access to the shared mailbox, or changes it. */
  @Put(':id/shared-mailboxes/:mailboxId/members')
  @BodySchema(GrantSchema)
  grantShared(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mailboxId') mailboxId: string,
    @Body() body: unknown,
    @Actor() actor: string,
  ): Promise<SharedMailboxView> {
    const { address, rights } = parse(GrantSchema, body);
    return this.shared.grant(id, parse(MessageIdSchema, mailboxId), address, rights, actor);
  }

  @Delete(':id/shared-mailboxes/:mailboxId/members/:memberId')
  @HttpCode(204)
  revokeShared(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mailboxId') mailboxId: string,
    @Param('memberId') memberId: string,
    @Actor() actor: string,
  ): Promise<void> {
    return this.shared.revoke(id, parse(MessageIdSchema, mailboxId), parse(MessageIdSchema, memberId), actor);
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
