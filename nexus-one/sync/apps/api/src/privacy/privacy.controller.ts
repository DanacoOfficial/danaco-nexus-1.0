import { Controller, Delete, Get, Header, Param, ParseUUIDPipe, Post } from '@nestjs/common';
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
import { PrivacyService } from './privacy.service.js';

const deletionSchema = z.object({ password: z.string().max(256).optional() });
const exportSchema = z.object({
  id: z.uuid(),
  status: z.literal('ready'),
  expiresAt: z.iso.datetime(),
});
const deletionScheduledSchema = z.object({
  status: z.literal('pending_deletion'),
  deletionScheduledAt: z.iso.datetime(),
});

@ApiTags('privacy')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.account')
@Controller('v1/me')
export class PrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Post('export')
  @RateLimit({ name: 'export', limit: 5, windowSeconds: 3600 })
  @ApiZodResponse(201, exportSchema, 'Export prepared; download it before it expires')
  @ApiProblems(401, 429)
  requestExport(@CurrentPrincipal() principal: Principal, @Meta() meta: RequestMeta) {
    return this.privacy.requestExport(principal.accountId, meta);
  }

  @Get('export/:id')
  @Header('Content-Disposition', 'attachment; filename="nexus-account-export.json"')
  @ApiZodResponse(
    200,
    z.looseObject({ format: z.literal('nexus-account-export/1') }),
    'Export document',
  )
  @ApiProblems(401, 404)
  getExport(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.privacy.getExport(principal.accountId, id);
  }

  @Post('deletion')
  @RateLimit({ name: 'deletion', limit: 5, windowSeconds: 3600 })
  @ApiZodBody(deletionSchema)
  @ApiZodResponse(201, deletionScheduledSchema, 'Deletion scheduled after the grace period')
  @ApiProblems(401, 403, 409, 429)
  schedule(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(deletionSchema) body: z.infer<typeof deletionSchema>,
    @Meta() meta: RequestMeta,
  ) {
    return this.privacy.scheduleDeletion(principal, body.password, meta);
  }

  @Delete('deletion')
  @ApiZodResponse(200, z.object({ status: z.literal('active') }), 'Deletion canceled')
  @ApiProblems(401, 409)
  cancel(@CurrentPrincipal() principal: Principal, @Meta() meta: RequestMeta) {
    return this.privacy.cancelDeletion(principal.accountId, meta);
  }
}
