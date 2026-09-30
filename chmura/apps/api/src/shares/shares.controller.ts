import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodResponse,
  CurrentPrincipal,
  DomainError,
  Public,
  RateLimit,
  RequireScopes,
  ZodBody,
  type Principal,
} from '@nexus/service-kit';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { ContentService } from '../files/content.service.js';
import { nodeSchema, sendObject } from '../files/files.controller.js';
import { NodesService } from '../files/nodes.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { SharesService } from './shares.service.js';

const shareInputSchema = z.object({
  permission: z.enum(['view', 'download', 'edit']),
  password: z.string().min(8).max(256).optional(),
  expiresAt: z.iso.datetime().optional(),
});
const shareSchema = z.object({
  id: z.uuid(),
  nodeId: z.uuid(),
  permission: z.enum(['view', 'download', 'edit']),
  passwordProtected: z.boolean(),
  expiresAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
const createdShareSchema = shareSchema.extend({ url: z.url(), token: z.string() });
const publicShareSchema = z.object({
  permission: z.enum(['view', 'download', 'edit']),
  passwordProtected: z.boolean(),
  expiresAt: z.iso.datetime().nullable(),
  node: nodeSchema.pick({
    id: true,
    kind: true,
    name: true,
    size: true,
    mimeType: true,
    updatedAt: true,
  }),
});

@ApiTags('shares')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.cloud')
@Controller('v1')
export class SharesController {
  constructor(private readonly shares: SharesService) {}

  @Post('nodes/:id/shares')
  @ApiZodBody(shareInputSchema)
  @ApiZodResponse(201, createdShareSchema, 'Share link; the token is shown only now')
  @ApiProblems(404, 422)
  create(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @ZodBody(shareInputSchema) body: z.infer<typeof shareInputSchema>,
  ) {
    return this.shares.create(principal.accountId, principal.plan, id, body);
  }

  @Get('nodes/:id/shares')
  @ApiZodResponse(200, z.object({ items: z.array(shareSchema) }), 'Active share links of the item')
  @ApiProblems(404)
  async list(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return { items: await this.shares.list(principal.accountId, id) };
  }

  @Delete('shares/:id')
  @HttpCode(204)
  @ApiProblems(404)
  async revoke(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.shares.revoke(principal.accountId, id);
  }
}

/** Anonymous access through a share link. */
@ApiTags('public shares')
@Controller('v1/public/shares/:token')
export class PublicSharesController {
  constructor(
    private readonly shares: SharesService,
    private readonly nodes: NodesService,
    private readonly content: ContentService,
    private readonly uploads: UploadsService,
  ) {}

  @Public()
  @Get()
  @RateLimit({ name: 'share-open', limit: 120, windowSeconds: 60 })
  @ApiZodResponse(200, publicShareSchema, 'What the link opens')
  @ApiProblems(404, 429)
  async describe(@Param('token') token: string) {
    const { share, node } = await this.shares.resolve(token);
    const [view] = await this.nodes.withScanStatus([node]);
    return {
      permission: share.permission,
      passwordProtected: share.passwordHash !== null,
      expiresAt: share.expiresAt?.toISOString() ?? null,
      node: {
        id: view!.id,
        kind: view!.kind,
        name: view!.name,
        size: view!.size,
        mimeType: view!.mimeType,
        updatedAt: view!.updatedAt,
      },
    };
  }

  @Public()
  @Post('unlock')
  @HttpCode(200)
  @RateLimit({ name: 'share-unlock', limit: 10, windowSeconds: 300 })
  @ApiZodBody(z.object({ password: z.string().max(256) }))
  @ApiZodResponse(
    200,
    z.object({ grant: z.string(), expiresAt: z.iso.datetime() }),
    'Access grant for one hour',
  )
  @ApiProblems(401, 404, 429)
  unlock(
    @Param('token') token: string,
    @ZodBody(z.object({ password: z.string().max(256) })) body: { password: string },
  ) {
    return this.shares.unlock(token, body.password);
  }

  @Public()
  @Get('items')
  @ApiZodResponse(
    200,
    z.object({ items: z.array(nodeSchema) }),
    'Contents of the shared folder or a folder below it',
  )
  @ApiProblems(401, 404, 422)
  async items(
    @Param('token') token: string,
    @Query('folderId') folderId: string | undefined,
    @Headers('x-share-grant') grant: string | undefined,
  ) {
    const { node } = await this.shares.access(token, grant);
    if (node.kind !== 'folder') throw new DomainError('not_a_folder', 422, 'Not a folder');
    return { items: await this.shares.sharedChildren(node, folderId) };
  }

  @Public()
  @Get('files/:fileId/content')
  @ApiProblems(401, 403, 404, 409, 416)
  async download(
    @Param('token') token: string,
    @Param('fileId', new ParseUUIDPipe()) fileId: string,
    @Query('grant') grant: string | undefined,
    @Query('disposition') disposition: string | undefined,
    @Headers('range') range: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    const { share, node } = await this.shares.access(token, grant);
    const { node: file, version } = await this.shares.sharedFile(node, fileId);
    // "view" links display content; saving it as a file needs a "download" link.
    const inline = share.permission === 'view' || disposition === 'inline';
    return sendObject(reply, this.content, version, {
      name: file.name,
      mimeType: file.mimeType,
      scanStatus: version.scanStatus,
      disposition: inline ? 'inline' : 'attachment',
      range,
    });
  }

  @Public()
  @Put('files/:fileId/content')
  @HttpCode(204)
  @RateLimit({ name: 'share-edit', limit: 30, windowSeconds: 300 })
  @ApiProblems(401, 403, 404, 413, 415)
  async replace(
    @Param('token') token: string,
    @Param('fileId', new ParseUUIDPipe()) fileId: string,
    @Headers('x-share-grant') grant: string | undefined,
    @Body() body: unknown,
  ) {
    const { share, node } = await this.shares.access(token, grant);
    if (share.permission !== 'edit')
      throw new DomainError('share_read_only', 403, 'This link does not allow editing');
    if (!Buffer.isBuffer(body))
      throw new DomainError(
        'unsupported_media_type',
        415,
        'Send the file as application/octet-stream',
      );
    const { node: file } = await this.shares.sharedFile(node, fileId);
    await this.uploads.replace({ accountId: node.accountId, plan: share.ownerPlan }, file.id, body);
  }
}
