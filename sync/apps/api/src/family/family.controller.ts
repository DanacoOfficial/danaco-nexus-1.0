import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodResponse,
  CurrentPrincipal,
  RequireScopes,
  ZodBody,
  type Principal,
} from '@nexus/service-kit';
import { z } from 'zod';
import { Meta, type RequestMeta } from '../common/request-meta.js';
import { RateLimit } from '../common/rate-limit.guard.js';
import { FamilyService, MAX_FILTER_HOSTS } from './family.service.js';

const filterSchema = z.object({
  mode: z.enum(['blocklist', 'allowlist']),
  allowedHosts: z.array(z.string().max(253)).max(MAX_FILTER_HOSTS),
  blockedHosts: z.array(z.string().max(253)).max(MAX_FILTER_HOSTS),
});
const childSchema = z.object({
  accountId: z.uuid(),
  email: z.string(),
  displayName: z.string(),
  filter: filterSchema,
});
const inviteSchema = z.object({ code: z.string(), expiresAt: z.iso.datetime() });
const acceptSchema = z.object({ code: z.string().trim().min(6).max(32) });
const parentSchema = z.object({ accountId: z.uuid(), displayName: z.string() });

/** Parent panel: linking a child's account and managing its content filter (ADR-0033). */
@ApiTags('family')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.account')
@Controller('v1/me/family')
export class FamilyController {
  constructor(private readonly family: FamilyService) {}

  @Post('invites')
  @RateLimit({ name: 'family-invite', limit: 10, windowSeconds: 3600 })
  @ApiZodResponse(201, inviteSchema, 'One-time code the child enters on their account')
  @ApiProblems(401, 429)
  invite(@CurrentPrincipal() principal: Principal, @Meta() meta: RequestMeta) {
    return this.family.createInvite(principal.accountId, meta);
  }

  @Post('accept')
  @HttpCode(204)
  @RateLimit({ name: 'family-accept', limit: 10, windowSeconds: 3600 })
  @ApiZodBody(acceptSchema)
  @ApiProblems(401, 404, 409, 422, 429)
  async accept(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(acceptSchema) body: z.infer<typeof acceptSchema>,
    @Meta() meta: RequestMeta,
  ) {
    await this.family.acceptInvite(principal.accountId, body.code, meta);
  }

  @Get('children')
  @ApiZodResponse(200, z.object({ items: z.array(childSchema) }), 'Linked child accounts')
  @ApiProblems(401)
  async children(@CurrentPrincipal() principal: Principal) {
    return { items: await this.family.listChildren(principal.accountId) };
  }

  @Get('parents')
  @ApiZodResponse(
    200,
    z.object({ items: z.array(parentSchema) }),
    'Parents supervising this account',
  )
  @ApiProblems(401)
  async parents(@CurrentPrincipal() principal: Principal) {
    return { items: await this.family.parentsOf(principal.accountId) };
  }

  @Put('children/:childId/filter')
  @ApiZodBody(filterSchema)
  @ApiZodResponse(200, filterSchema, 'Filter as stored (normalized hosts)')
  @ApiProblems(401, 404, 409, 422)
  setFilter(
    @CurrentPrincipal() principal: Principal,
    @Param('childId', ParseUUIDPipe) childId: string,
    @ZodBody(filterSchema) body: z.infer<typeof filterSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return this.family.setFilter(principal.accountId, childId, body, meta);
  }

  @Delete('children/:childId')
  @HttpCode(204)
  @ApiProblems(401, 404)
  async remove(
    @CurrentPrincipal() principal: Principal,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Meta() meta: RequestMeta,
  ) {
    await this.family.removeChild(principal.accountId, childId, meta);
  }
}
