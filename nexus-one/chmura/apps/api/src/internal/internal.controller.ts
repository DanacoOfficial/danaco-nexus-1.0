import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeController, ApiTags } from '@nestjs/swagger';
import {
  ApiZodResponse,
  CurrentPrincipal,
  DomainError,
  ForbiddenError,
  NotFoundError,
  Public,
  RequireScopes,
  type Principal,
} from '@nexus/service-kit';
import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AccountKeysService } from '../crypto/account-keys.service.js';
import { DATABASE, type Database } from '../database/db.js';
import {
  avatars,
  backups,
  fileVersions,
  nodes,
  shares,
  uploads,
  usage,
} from '../database/schema.js';
import { ObjectStore } from '../storage/object-store.js';

/** Largest avatar accepted (Nexus Account re-encodes images to 512 px WebP, well below this). */
export const MAX_AVATAR_BYTES = 1024 * 1024;

function requireAccountService(principal: Principal): void {
  if (principal.service !== 'account')
    throw new ForbiddenError('service_token_required', 'Only Nexus Account may call this endpoint');
}

/** Calls from Nexus Account with service tokens (svc=account, aud=cloud). */
@ApiExcludeController()
@RequireScopes('internal')
@Controller('v1/internal')
export class InternalController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly store: ObjectStore,
    private readonly keys: AccountKeysService,
  ) {}

  @Put('avatars')
  async putAvatar(@CurrentPrincipal() principal: Principal, @Req() request: FastifyRequest) {
    requireAccountService(principal);
    const body = request.body as Buffer;
    const contentType = String(request.headers['content-type'] ?? '');
    if (!['image/webp', 'image/png', 'image/jpeg'].includes(contentType)) {
      throw new DomainError('unsupported_media_type', 415, 'Unsupported media type');
    }
    if (!Buffer.isBuffer(body) || body.length === 0 || body.length > MAX_AVATAR_BYTES) {
      throw new DomainError('invalid_avatar', 422, 'Avatar image missing or too large');
    }
    const fileId = randomUUID();
    const objectKey = `avatars/${principal.accountId}/${fileId}`;
    await this.store.put(objectKey, body, contentType);
    const [previous] = await this.db
      .select()
      .from(avatars)
      .where(eq(avatars.accountId, principal.accountId));
    await this.db
      .insert(avatars)
      .values({ accountId: principal.accountId, fileId, objectKey, contentType, size: body.length })
      .onConflictDoUpdate({
        target: avatars.accountId,
        set: { fileId, objectKey, contentType, size: body.length, updatedAt: new Date() },
      });
    if (previous) await this.store.remove([previous.objectKey]);
    return { fileId };
  }

  @Delete('avatars')
  @HttpCode(204)
  async deleteAvatar(@CurrentPrincipal() principal: Principal) {
    requireAccountService(principal);
    const [removed] = await this.db
      .delete(avatars)
      .where(eq(avatars.accountId, principal.accountId))
      .returning();
    if (!removed) throw new NotFoundError('Avatar');
    await this.store.remove([removed.objectKey]);
  }

  /** Erases everything of a deleted account (Nexus Account purge job, RODO art. 17). */
  @Delete('accounts/:id')
  @HttpCode(204)
  async deleteAccount(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    requireAccountService(principal);
    if (principal.accountId !== id) throw new ForbiddenError('account_mismatch');
    const keys = await this.db.transaction(async (tx) => {
      const objectKeys = [
        ...(await tx
          .select({ key: fileVersions.objectKey })
          .from(fileVersions)
          .where(eq(fileVersions.accountId, id))),
        ...(await tx
          .select({ key: backups.objectKey })
          .from(backups)
          .where(eq(backups.accountId, id))),
        ...(await tx
          .select({ key: avatars.objectKey })
          .from(avatars)
          .where(eq(avatars.accountId, id))),
      ].map((row) => row.key);
      const pending = await tx.select().from(uploads).where(eq(uploads.accountId, id));
      await tx.delete(shares).where(eq(shares.accountId, id));
      await tx.delete(nodes).where(eq(nodes.accountId, id));
      await tx.delete(backups).where(eq(backups.accountId, id));
      await tx.delete(avatars).where(eq(avatars.accountId, id));
      await tx.delete(uploads).where(eq(uploads.accountId, id));
      await tx.delete(usage).where(eq(usage.accountId, id));
      return { objectKeys, pending };
    });
    for (const upload of keys.pending)
      await this.store.abortMultipart(upload.objectKey, upload.s3UploadId).catch(() => undefined);
    await this.store.remove(keys.objectKeys);
    // Dropping the wrapped key makes any copy of the ciphertext (backups, replicas) unreadable.
    await this.keys.forget(id);
  }
}

@ApiTags('avatars')
@Controller('v1/public/avatars')
export class PublicAvatarsController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly store: ObjectStore,
  ) {}

  @Public()
  @Get(':accountId')
  async avatar(
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Res() reply: FastifyReply,
  ) {
    const [avatar] = await this.db.select().from(avatars).where(eq(avatars.accountId, accountId));
    if (!avatar) throw new NotFoundError('Avatar');
    // URLs carry ?v=<fileId>, so a changed avatar is a new URL and caching can be long.
    return reply
      .status(200)
      .headers({
        'Content-Type': avatar.contentType,
        'Content-Length': String(avatar.size),
        'Cache-Control': 'public, max-age=86400, immutable',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      })
      .send(await this.store.read(avatar.objectKey));
  }
}

const exportSchema = z.object({
  format: z.literal('nexus-cloud-export/1'),
  usage: z.object({ bytesUsed: z.number().int() }),
  files: z.array(
    z.object({
      id: z.uuid(),
      path: z.string(),
      kind: z.enum(['folder', 'file']),
      size: z.number().int(),
      trashed: z.boolean(),
      versions: z.array(
        z.object({
          versionNo: z.number().int(),
          size: z.number().int(),
          createdAt: z.iso.datetime(),
        }),
      ),
    }),
  ),
  shares: z.array(
    z.object({
      nodeId: z.uuid(),
      permission: z.string(),
      createdAt: z.iso.datetime(),
      revoked: z.boolean(),
    }),
  ),
  backups: z.array(
    z.object({
      deviceName: z.string(),
      profileName: z.string(),
      size: z.number().int(),
      createdAt: z.iso.datetime(),
    }),
  ),
});

/** Machine-readable inventory for the account data export (Nexus Account links here). */
@ApiTags('files')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.cloud')
@Controller('v1/me/export')
export class CloudExportController {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  @Get()
  @ApiZodResponse(
    200,
    exportSchema,
    'Inventory of stored files, shares and backups; file content is downloaded per file',
  )
  async export(@CurrentPrincipal() principal: Principal) {
    const id = principal.accountId;
    const [allNodes, versions, shareRows, backupRows, usageRows] = await Promise.all([
      this.db.select().from(nodes).where(eq(nodes.accountId, id)),
      this.db.select().from(fileVersions).where(eq(fileVersions.accountId, id)),
      this.db.select().from(shares).where(eq(shares.accountId, id)),
      this.db.select().from(backups).where(eq(backups.accountId, id)),
      this.db.select().from(usage).where(eq(usage.accountId, id)),
    ]);
    const byId = new Map(allNodes.map((n) => [n.id, n]));
    const pathOf = (nodeId: string): string => {
      const node = byId.get(nodeId)!;
      return node.parentId ? `${pathOf(node.parentId)}/${node.name}` : '';
    };
    return {
      format: 'nexus-cloud-export/1' as const,
      usage: { bytesUsed: usageRows[0]?.bytesUsed ?? 0 },
      files: allNodes
        .filter((n) => n.parentId !== null)
        .map((n) => ({
          id: n.id,
          path: pathOf(n.id),
          kind: n.kind,
          size: n.size,
          trashed: n.trashedAt !== null,
          versions: versions
            .filter((v) => v.nodeId === n.id)
            .sort((a, b) => a.versionNo - b.versionNo)
            .map((v) => ({
              versionNo: v.versionNo,
              size: v.size,
              createdAt: v.createdAt.toISOString(),
            })),
        })),
      shares: shareRows.map((s) => ({
        nodeId: s.nodeId,
        permission: s.permission,
        createdAt: s.createdAt.toISOString(),
        revoked: s.revokedAt !== null,
      })),
      backups: backupRows.map((b) => ({
        deviceName: b.deviceName,
        profileName: b.profileName,
        size: b.size,
        createdAt: b.createdAt.toISOString(),
      })),
    };
  }
}
