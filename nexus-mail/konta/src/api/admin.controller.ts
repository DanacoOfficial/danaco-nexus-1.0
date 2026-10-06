import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { type Kysely, sql } from 'kysely';
import { z } from 'zod';
import { Errors } from '../common/errors.js';
import { Context, type RequestContext } from '../common/request-context.js';
import { ZodBody, ZodPipe } from '../common/zod-api.js';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';
import { AccessTokenGuard, RequireScopes } from '../oidc/access-token.guard.js';
import { SessionRevocationService } from '../oidc/session-revocation.service.js';
import { type SecurityEvent, SecurityLogService } from '../security-log/security-log.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { type Profile, toProfile } from './me.controller.js';

const SearchSchema = z.object({
  query: z.string().max(254).default(''),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
const RolesSchema = z.object({
  roles: z.array(z.enum(['admin', 'domain-admin', 'support', 'auditor'])).max(4),
});
const OrganizationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/),
  mfaRequired: z.boolean().default(false),
  passwordMinLength: z.number().int().min(8).max(128).default(12),
});
const OrganizationPolicySchema = z
  .object({ mfaRequired: z.boolean(), passwordMinLength: z.number().int().min(8).max(128) })
  .partial();
const MembershipSchema = z.object({ organizationId: z.uuid().nullable() });
const MailAddressSchema = z.object({ address: z.email().max(254).nullable() });

interface OrganizationView {
  id: string;
  name: string;
  slug: string;
  mfaRequired: boolean;
  passwordMinLength: number;
}

/**
 * Administrative API for the admin portal and service clients. Requires the `accounts:admin` scope,
 * which Nexus Accounts grants only to users holding the `admin` role or to registered service clients.
 */
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@RequireScopes('accounts:admin')
@Controller('v1/admin')
export class AdminController {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    private readonly users: UsersRepository,
    private readonly revocation: SessionRevocationService,
    private readonly securityLog: SecurityLogService,
  ) {}

  private async assertAdmin(request: Request): Promise<void> {
    const principal = request.principal;
    if (!principal) throw Errors.unauthorized();
    if (!principal.isUser) return;
    const actor = await this.users.byId(principal.subject);
    if (!actor?.roles.includes('admin')) throw Errors.forbidden();
  }

  @Get('users')
  async search(
    @Req() request: Request,
    @Query(new ZodPipe(SearchSchema)) query: z.output<typeof SearchSchema>,
  ): Promise<{ users: Profile[]; total: number }> {
    await this.assertAdmin(request);
    const result = await this.users.search(query.query, query.limit, query.offset);
    return { users: result.users.map(toProfile), total: result.total };
  }

  @Get('users/:id')
  async get(@Req() request: Request, @Param('id', ParseUUIDPipe) id: string): Promise<Profile> {
    await this.assertAdmin(request);
    const user = await this.users.byId(id);
    if (!user) throw Errors.notFound('The user');
    return toProfile(user);
  }

  @Get('users/:id/security-events')
  async events(@Req() request: Request, @Param('id', ParseUUIDPipe) id: string): Promise<SecurityEvent[]> {
    await this.assertAdmin(request);
    return this.securityLog.forUser(id, 200);
  }

  @Post('users/:id/disable')
  @HttpCode(204)
  async disable(
    @Req() request: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Context() context: RequestContext,
  ): Promise<void> {
    await this.assertAdmin(request);
    if (request.principal?.subject === id)
      throw Errors.conflict('self_disable', 'Administrators cannot disable their own account.');
    const user = await this.users.byId(id);
    if (!user) throw Errors.notFound('The user');
    await this.users.update(id, { status: 'disabled' });
    await this.revocation.revokeAllForUser(id, null);
    await this.securityLog.record('account_disabled', id, context, { by: request.principal?.subject });
  }

  @Post('users/:id/enable')
  @HttpCode(204)
  async enable(
    @Req() request: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Context() context: RequestContext,
  ): Promise<void> {
    await this.assertAdmin(request);
    const user = await this.users.byId(id);
    if (!user) throw Errors.notFound('The user');
    await this.users.update(id, {
      status: user.email_verified_at ? 'active' : 'pending',
      failed_login_count: 0,
      locked_until: null,
    });
    await this.securityLog.record('account_enabled', id, context, { by: request.principal?.subject });
  }

  /**
   * Mailbox address of the account (ADR-0022), set by Account Center after the control plane created
   * the mailbox; tokens for the mail server carry it as `email`.
   */
  @Put('users/:id/mail-address')
  @HttpCode(204)
  @ZodBody(MailAddressSchema)
  async setMailAddress(
    @Req() request: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(MailAddressSchema)) body: z.output<typeof MailAddressSchema>,
    @Context() context: RequestContext,
  ): Promise<void> {
    await this.assertAdmin(request);
    const user = await this.users.byId(id);
    if (!user) throw Errors.notFound('The user');
    const address = body.address?.toLowerCase() ?? null;
    if (address) {
      const holder = await this.db
        .selectFrom('users')
        .select('id')
        .where(sql`lower(mail_address)`, '=', address)
        .executeTakeFirst();
      if (holder && holder.id !== id)
        throw Errors.conflict('mail_address_taken', 'The mailbox address belongs to another account.');
    }
    await this.users.update(id, { mail_address: address });
    await this.securityLog.record('mail_address_changed', id, context, { by: request.principal?.subject });
  }

  @Post('users/:id/revoke-sessions')
  @HttpCode(200)
  async revokeSessions(
    @Req() request: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Context() context: RequestContext,
  ): Promise<{ revoked: number }> {
    await this.assertAdmin(request);
    const revoked = await this.revocation.revokeAllForUser(id, null);
    await this.securityLog.record('device_revoked', id, context, {
      by: request.principal?.subject,
      all: true,
    });
    return { revoked };
  }

  /** Role changes are limited to known roles; an administrator cannot remove their own admin role. */
  @Patch('users/:id/roles')
  @ZodBody(RolesSchema)
  async setRoles(
    @Req() request: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(RolesSchema)) body: z.output<typeof RolesSchema>,
  ): Promise<Profile> {
    await this.assertAdmin(request);
    if (request.principal?.subject === id && !body.roles.includes('admin')) {
      throw Errors.conflict('self_demotion', 'Administrators cannot remove their own admin role.');
    }
    const user = await this.users.byId(id);
    if (!user) throw Errors.notFound('The user');
    return toProfile(await this.users.update(id, { roles: [...new Set(body.roles)] }));
  }

  @Patch('users/:id/organization')
  @ZodBody(MembershipSchema)
  async setOrganization(
    @Req() request: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(MembershipSchema)) body: z.output<typeof MembershipSchema>,
  ): Promise<Profile> {
    await this.assertAdmin(request);
    if (body.organizationId) {
      const organization = await this.db
        .selectFrom('organizations')
        .select('id')
        .where('id', '=', body.organizationId)
        .executeTakeFirst();
      if (!organization) throw Errors.notFound('The organization');
    }
    const user = await this.users.byId(id);
    if (!user) throw Errors.notFound('The user');
    return toProfile(await this.users.update(id, { organization_id: body.organizationId }));
  }

  @Get('organizations')
  async organizations(@Req() request: Request): Promise<OrganizationView[]> {
    await this.assertAdmin(request);
    const rows = await this.db.selectFrom('organizations').selectAll().orderBy('name').execute();
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      mfaRequired: row.mfa_required,
      passwordMinLength: row.password_min_length,
    }));
  }

  @Post('organizations')
  @ZodBody(OrganizationSchema)
  async createOrganization(
    @Req() request: Request,
    @Body(new ZodPipe(OrganizationSchema)) body: z.output<typeof OrganizationSchema>,
  ): Promise<OrganizationView> {
    await this.assertAdmin(request);
    const existing = await this.db
      .selectFrom('organizations')
      .select('id')
      .where('slug', '=', body.slug)
      .executeTakeFirst();
    if (existing) throw Errors.conflict('slug_taken', 'An organization with this identifier already exists.');
    const row = await this.db
      .insertInto('organizations')
      .values({
        name: body.name,
        slug: body.slug,
        mfa_required: body.mfaRequired,
        password_min_length: body.passwordMinLength,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      mfaRequired: row.mfa_required,
      passwordMinLength: row.password_min_length,
    };
  }

  @Patch('organizations/:id')
  @ZodBody(OrganizationPolicySchema)
  async updateOrganization(
    @Req() request: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(OrganizationPolicySchema)) body: z.output<typeof OrganizationPolicySchema>,
  ): Promise<OrganizationView> {
    await this.assertAdmin(request);
    const changes = {
      ...(body.mfaRequired !== undefined ? { mfa_required: body.mfaRequired } : {}),
      ...(body.passwordMinLength !== undefined ? { password_min_length: body.passwordMinLength } : {}),
    };
    // An empty patch would render `UPDATE … SET` without assignments, which PostgreSQL rejects.
    const row =
      Object.keys(changes).length === 0
        ? await this.db.selectFrom('organizations').selectAll().where('id', '=', id).executeTakeFirst()
        : await this.db
            .updateTable('organizations')
            .set(changes)
            .where('id', '=', id)
            .returningAll()
            .executeTakeFirst();
    if (!row) throw Errors.notFound('The organization');
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      mfaRequired: row.mfa_required,
      passwordMinLength: row.password_min_length,
    };
  }
}
