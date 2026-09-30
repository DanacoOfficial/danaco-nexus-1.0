import {
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodResponse,
  CurrentPrincipal,
  DomainError,
  Public,
  RequireScopes,
  ZodBody,
  type Principal,
} from '@nexus/service-kit';
import { and, eq } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import { DATABASE, type Database } from '../database/db.js';
import { fileVersions } from '../database/schema.js';
import { UsageService } from '../usage/usage.service.js';
import {
  ContentService,
  contentDisposition,
  parseRange,
  ScanBlockedError,
} from './content.service.js';
import { FileLinksService } from './file-links.service.js';
import { nodeNameSchema, NodesService } from './nodes.service.js';

export const nodeSchema = z.object({
  id: z.uuid(),
  parentId: z.uuid().nullable(),
  kind: z.enum(['folder', 'file']),
  name: z.string(),
  size: z.number().int(),
  mimeType: z.string().nullable(),
  scanStatus: z.enum(['pending', 'clean', 'infected', 'unscanned']).nullable(),
  trashedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
const listSchema = z.object({ items: z.array(nodeSchema) });
const folderSchema = z.object({ parentId: z.uuid(), name: nodeNameSchema });
const updateSchema = z
  .object({ name: nodeNameSchema.optional(), parentId: z.uuid().optional() })
  .refine((v) => v.name !== undefined || v.parentId !== undefined, 'Give a new name or parent');
const versionSchema = z.object({
  id: z.uuid(),
  versionNo: z.number().int(),
  size: z.number().int(),
  sha256: z.string().nullable(),
  scanStatus: z.enum(['pending', 'clean', 'infected', 'unscanned']),
  current: z.boolean(),
  createdAt: z.iso.datetime(),
});
const usageSchema = z.object({
  plan: z.string(),
  bytesUsed: z.number().int(),
  bytesReserved: z.number().int(),
  quotaBytes: z.number().int(),
  maxUploadBytes: z.number().int(),
});

/** Downloads are served as attachments or inline, never interpreted by the API origin. */
export const CONTENT_SECURITY_HEADERS = {
  'Content-Security-Policy': "sandbox; default-src 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-site',
};

@ApiTags('files')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.cloud')
@Controller('v1')
export class FilesController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly nodes: NodesService,
    private readonly content: ContentService,
    private readonly usage: UsageService,
    private readonly links: FileLinksService,
  ) {}

  @Get('nodes/root')
  @ApiZodResponse(200, nodeSchema, 'Root folder')
  async root(@CurrentPrincipal() principal: Principal) {
    const [root] = await this.nodes.withScanStatus([await this.nodes.root(principal.accountId)]);
    return root;
  }

  @Get('nodes/:id')
  @ApiZodResponse(
    200,
    nodeSchema.extend({ path: z.array(z.object({ id: z.uuid(), name: z.string() })) }),
    'Item with its folder path',
  )
  @ApiProblems(404)
  async node(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const [node] = await this.nodes.withScanStatus([await this.nodes.get(principal.accountId, id)]);
    return { ...node!, path: await this.nodes.path(principal.accountId, id) };
  }

  @Get('nodes/:id/children')
  @ApiZodResponse(200, listSchema, 'Folder contents, folders first')
  @ApiProblems(404, 422)
  async children(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return { items: await this.nodes.children(principal.accountId, id) };
  }

  @Post('folders')
  @ApiZodBody(folderSchema)
  @ApiZodResponse(201, nodeSchema, 'Folder created')
  @ApiProblems(404, 409, 422)
  createFolder(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(folderSchema) body: z.infer<typeof folderSchema>,
  ) {
    return this.nodes.createFolder(principal.accountId, body.parentId, body.name);
  }

  @Patch('nodes/:id')
  @ApiZodBody(updateSchema)
  @ApiZodResponse(200, nodeSchema, 'Renamed or moved')
  @ApiProblems(404, 409, 422)
  update(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @ZodBody(updateSchema) body: z.infer<typeof updateSchema>,
  ) {
    return this.nodes.update(principal.accountId, id, body);
  }

  @Delete('nodes/:id')
  @HttpCode(204)
  @ApiProblems(404, 422)
  async trash(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.nodes.trash(principal.accountId, id);
  }

  @Get('files/:id/content')
  @ApiQuery({ name: 'versionId', required: false, schema: { type: 'string', format: 'uuid' } })
  @ApiQuery({
    name: 'disposition',
    required: false,
    schema: { type: 'string', enum: ['inline', 'attachment'] },
  })
  @ApiProblems(403, 404, 409, 416)
  async download(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('versionId') versionId: string | undefined,
    @Query('disposition') disposition: string | undefined,
    @Headers('range') rangeHeader: string | undefined,
    @Res() reply: FastifyReply,
  ) {
    const file = await this.nodes.get(principal.accountId, id);
    if (file.kind !== 'file') throw new DomainError('not_a_file', 422, 'Not a file');
    const [version] = await this.db
      .select()
      .from(fileVersions)
      .where(
        and(eq(fileVersions.nodeId, id), eq(fileVersions.id, versionId ?? file.currentVersionId!)),
      );
    if (!version)
      throw new DomainError('not_found', 404, 'Resource not found', 'Version does not exist');
    return sendObject(
      reply,
      this.content,
      { ...version, accountId: principal.accountId },
      {
        name: file.name,
        mimeType: file.mimeType,
        scanStatus: version.scanStatus,
        disposition: disposition === 'inline' ? 'inline' : 'attachment',
        range: rangeHeader,
      },
    );
  }

  @Post('files/:id/link')
  @HttpCode(200)
  @ApiQuery({ name: 'versionId', required: false, schema: { type: 'string', format: 'uuid' } })
  @ApiZodResponse(
    200,
    z.object({ url: z.url(), expiresAt: z.iso.datetime() }),
    'Signed download URL, valid five minutes',
  )
  @ApiProblems(404, 422)
  async link(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('versionId') versionId: string | undefined,
  ) {
    const file = await this.nodes.get(principal.accountId, id);
    if (file.kind !== 'file') throw new DomainError('not_a_file', 422, 'Not a file');
    return this.links.create(principal.accountId, id, versionId ?? file.currentVersionId!);
  }

  @Get('files/:id/versions')
  @ApiZodResponse(200, z.object({ items: z.array(versionSchema) }), 'Versions, newest first')
  @ApiProblems(404, 422)
  async versions(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return { items: await this.nodes.versions(principal.accountId, id) };
  }

  @Post('files/:id/versions/:versionId/restore')
  @ApiZodResponse(201, nodeSchema, 'Version made current')
  @ApiProblems(404)
  restoreVersion(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('versionId', new ParseUUIDPipe()) versionId: string,
  ) {
    return this.nodes.restoreVersion(principal.accountId, id, versionId);
  }

  @Get('trash')
  @ApiZodResponse(200, listSchema, 'Deleted items, newest first')
  async trashList(@CurrentPrincipal() principal: Principal) {
    return { items: await this.nodes.trashList(principal.accountId) };
  }

  @Post('trash/:id/restore')
  @ApiZodResponse(201, nodeSchema, 'Restored item')
  @ApiProblems(404, 422)
  restore(@CurrentPrincipal() principal: Principal, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.nodes.restore(principal.accountId, id);
  }

  @Delete('trash/:id')
  @HttpCode(204)
  @ApiProblems(404)
  async purge(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.nodes.purge(principal.accountId, id);
  }

  @Delete('trash')
  @ApiZodResponse(200, z.object({ purged: z.number().int() }), 'Trash emptied')
  async emptyTrash(@CurrentPrincipal() principal: Principal) {
    return { purged: await this.nodes.emptyTrash(principal.accountId) };
  }

  @Get('usage')
  @ApiZodResponse(200, usageSchema, 'Storage used and plan limits')
  usageOf(@CurrentPrincipal() principal: Principal) {
    return this.usage.get(principal.accountId, principal.plan);
  }
}

/** Downloads through signed links (FileLinksService). */
@ApiTags('files')
@Controller('v1/public/files')
export class PublicFilesController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly nodes: NodesService,
    private readonly content: ContentService,
    private readonly links: FileLinksService,
  ) {}

  @Public()
  @Get(':id/content')
  @ApiProblems(401, 403, 404, 409, 416)
  async download(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: Record<string, string | undefined>,
    @Headers('range') range: string | undefined,
    @Res() reply: FastifyReply,
  ): Promise<FastifyReply> {
    const { accountId, versionId } = this.links.verify(id, query);
    const file = await this.nodes.get(accountId, id);
    const [version] = await this.db
      .select()
      .from(fileVersions)
      .where(and(eq(fileVersions.nodeId, id), eq(fileVersions.id, versionId)));
    if (!version)
      throw new DomainError('not_found', 404, 'Resource not found', 'Version does not exist');
    return sendObject(reply, this.content, version, {
      name: file.name,
      mimeType: file.mimeType,
      scanStatus: version.scanStatus,
      disposition: 'attachment',
      range,
    });
  }
}

/** Streams a stored object with Range support and download-safe headers. */
export async function sendObject(
  reply: FastifyReply,
  content: ContentService,
  object: { accountId: string; objectKey: string; noncePrefix: Buffer; size: number },
  options: {
    name: string;
    mimeType: string | null;
    scanStatus: 'pending' | 'clean' | 'infected' | 'unscanned' | null;
    disposition: 'inline' | 'attachment';
    range: string | undefined;
  },
): Promise<FastifyReply> {
  if (options.scanStatus === 'pending' || options.scanStatus === 'infected')
    throw new ScanBlockedError(options.scanStatus);
  const range = parseRange(options.range, object.size);
  if (range === 'unsatisfiable') {
    throw new DomainError(
      'range_not_satisfiable',
      416,
      'Range not satisfiable',
      `The file has ${object.size} bytes`,
      {},
    );
  }
  const headers: Record<string, string> = {
    ...CONTENT_SECURITY_HEADERS,
    'Accept-Ranges': 'bytes',
    'Content-Type':
      options.disposition === 'inline'
        ? (options.mimeType ?? 'application/octet-stream')
        : 'application/octet-stream',
    'Content-Disposition': contentDisposition(options.disposition, options.name),
    'Cache-Control': 'private, no-store',
    'Content-Length': String(range ? range.end - range.start + 1 : object.size),
  };
  if (range) headers['Content-Range'] = `bytes ${range.start}-${range.end}/${object.size}`;
  const body = await content.open(object, range);
  return reply
    .status(range ? 206 : 200)
    .headers(headers)
    .send(body);
}
