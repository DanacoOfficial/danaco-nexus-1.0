import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodResponse,
  CurrentPrincipal,
  NotFoundError,
  RequireScopes,
  type Principal,
} from '@nexus/service-kit';
import { and, desc, eq } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { DATABASE, type Database } from '../database/db.js';
import { backups } from '../database/schema.js';
import { ContentService } from '../files/content.service.js';
import { sendObject } from '../files/files.controller.js';
import { ObjectStore } from '../storage/object-store.js';
import { UsageService } from '../usage/usage.service.js';

const backupSchema = z.object({
  id: z.uuid(),
  deviceName: z.string(),
  profileName: z.string(),
  size: z.number().int(),
  createdAt: z.iso.datetime(),
});

/**
 * Browser profile backups. Nexus One uploads them with tus (metadata kind=backup, deviceName,
 * profileName); the newest five per device and profile are kept.
 */
@ApiTags('backups')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.cloud')
@Controller('v1/backups')
export class BackupsController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly content: ContentService,
    private readonly store: ObjectStore,
    private readonly usage: UsageService,
  ) {}

  private async find(accountId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(backups)
      .where(and(eq(backups.id, id), eq(backups.accountId, accountId)));
    if (!row) throw new NotFoundError('Backup');
    return row;
  }

  @Get()
  @ApiZodResponse(200, z.object({ items: z.array(backupSchema) }), 'Backups, newest first')
  async list(@CurrentPrincipal() principal: Principal) {
    const rows = await this.db
      .select()
      .from(backups)
      .where(eq(backups.accountId, principal.accountId))
      .orderBy(desc(backups.createdAt));
    return {
      items: rows.map((b) => ({
        id: b.id,
        deviceName: b.deviceName,
        profileName: b.profileName,
        size: b.size,
        createdAt: b.createdAt.toISOString(),
      })),
    };
  }

  @Get(':id/content')
  @ApiProblems(404, 416)
  async download(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('range') range: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    const backup = await this.find(principal.accountId, id);
    return sendObject(reply, this.content, backup, {
      name: `${backup.profileName}-${backup.createdAt.toISOString().slice(0, 10)}.nexusbackup`,
      mimeType: 'application/octet-stream',
      scanStatus: null,
      disposition: 'attachment',
      range,
    });
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiProblems(404)
  async remove(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const backup = await this.find(principal.accountId, id);
    await this.db.transaction(async (tx) => {
      await tx.delete(backups).where(eq(backups.id, backup.id));
      await this.usage.free(tx, principal.accountId, backup.size);
    });
    await this.store.remove([backup.objectKey]);
  }
}
