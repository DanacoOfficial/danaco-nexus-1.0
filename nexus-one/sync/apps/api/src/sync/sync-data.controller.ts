import { Controller, Delete, Get, HttpCode } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodResponse,
  CurrentPrincipal,
  RequireScopes,
  type Principal,
} from '@nexus/service-kit';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { Meta, type RequestMeta } from '../common/request-meta.js';
import { SyncService } from './sync.service.js';

const statusSchema = z.object({
  types: z.array(z.object({ dataType: z.number().int(), items: z.number().int() })),
});

/** Portal view of the account's Nexus Sync data (the protocol endpoint itself is SyncController). */
@ApiTags('sync')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.account')
@Controller('v1/me/sync')
export class SyncDataController {
  constructor(
    private readonly sync: SyncService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiZodResponse(
    200,
    statusSchema,
    'Synchronized items per data type (EntitySpecifics field number)',
  )
  @ApiProblems(401)
  async status(@CurrentPrincipal() principal: Principal) {
    return { types: await this.sync.status(principal.accountId) };
  }

  /** Browsers notice the new store birthday and upload their local data again. */
  @Delete()
  @HttpCode(204)
  @ApiProblems(401)
  async clear(@CurrentPrincipal() principal: Principal, @Meta() meta: RequestMeta) {
    await this.sync.clearAccount(principal.accountId);
    await this.audit.record('sync_data_cleared', principal.accountId, meta);
  }
}
