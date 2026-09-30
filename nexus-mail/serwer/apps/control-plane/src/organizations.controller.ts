import { Body, Controller, HttpCode, Inject, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { SQL_POOL, type SqlPool } from './database/database.js';
import { ControlPlaneStore } from './database/store.js';
import { Actor, BodySchema, parse } from './http.js';
import { ServiceTokenGuard } from './service-auth.js';

const OrganizationSchema = z.object({ name: z.string().trim().min(1).max(200) });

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
}
