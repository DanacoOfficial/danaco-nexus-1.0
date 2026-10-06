import {
  Controller,
  Delete,
  Head,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeController } from '@nestjs/swagger';
import { CurrentPrincipal, DomainError, RequireScopes, type Principal } from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { CLOUD_CONFIG, type CloudConfig } from '../config.js';
import { UploadsService } from './uploads.service.js';

export const TUS_VERSION = '1.0.0';
export const TUS_EXTENSIONS = 'creation,termination,expiration';

/** tus Upload-Metadata: comma-separated "key base64value" pairs (value may be absent). */
export function parseUploadMetadata(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of (header ?? '').split(',')) {
    const [key, value] = pair.trim().split(' ');
    if (!key || !/^[\w.-]+$/.test(key)) continue;
    result[key] = value ? Buffer.from(value, 'base64').toString('utf8') : '';
  }
  return result;
}

function requireTus(version: string | undefined): void {
  if (version !== TUS_VERSION)
    throw new DomainError(
      'tus_version_unsupported',
      412,
      'Unsupported tus version',
      `Send Tus-Resumable: ${TUS_VERSION}`,
    );
}

function nonNegativeInteger(value: string | undefined, header: string): number {
  if (value === undefined || !/^\d+$/.test(value))
    throw new DomainError('invalid_header', 400, `Invalid ${header} header`);
  return Number(value);
}

/**
 * tus 1.0 endpoints (https://tus.io/protocols/resumable-upload). Binary protocol headers, not
 * JSON, so they are documented in docs/uploads.md instead of the OpenAPI contract.
 */
@ApiExcludeController()
@ApiBearerAuth('bearer')
@RequireScopes('nexus.cloud')
@Controller('v1/uploads')
export class UploadsController {
  constructor(
    private readonly uploads: UploadsService,
    @Inject(CLOUD_CONFIG) private readonly config: CloudConfig,
  ) {}

  /**
   * Every response carries the discovery headers: OPTIONS requests are answered by the CORS
   * preflight handler, so tus clients learn the protocol details from any reply instead.
   */
  private tusHeaders(reply: FastifyReply): FastifyReply {
    return reply
      .header('Tus-Resumable', TUS_VERSION)
      .header('Tus-Version', TUS_VERSION)
      .header('Tus-Extension', TUS_EXTENSIONS)
      .header('Tus-Max-Size', String(this.config.UPLOAD_CHUNK_LIMIT_BYTES))
      .header('Cache-Control', 'no-store');
  }

  @Post()
  async create(
    @CurrentPrincipal() principal: Principal,
    @Headers('tus-resumable') tus: string | undefined,
    @Headers('upload-length') length: string | undefined,
    @Headers('upload-metadata') metadata: string | undefined,
    @Res() reply: FastifyReply,
  ): Promise<FastifyReply> {
    requireTus(tus);
    const created = await this.uploads.create(principal, {
      length: nonNegativeInteger(length, 'Upload-Length'),
      metadata: parseUploadMetadata(metadata),
    });
    return this.tusHeaders(reply)
      .status(201)
      .header('Location', `${this.config.PUBLIC_ORIGIN}/v1/uploads/${created.id}`)
      .header('Upload-Expires', created.expiresAt.toUTCString())
      .send();
  }

  @Head(':id')
  async status(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() reply: FastifyReply,
  ): Promise<FastifyReply> {
    const status = await this.uploads.status(principal.accountId, id);
    return this.tusHeaders(reply)
      .status(200)
      .header('Upload-Offset', String(status.offset))
      .header('Upload-Length', String(status.length))
      .header('Upload-Expires', status.expiresAt.toUTCString())
      .send();
  }

  @Patch(':id')
  async append(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('tus-resumable') tus: string | undefined,
    @Headers('upload-offset') offset: string | undefined,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<FastifyReply> {
    requireTus(tus);
    if (request.headers['content-type'] !== 'application/offset+octet-stream') {
      throw new DomainError(
        'unsupported_media_type',
        415,
        'Unsupported media type',
        'Send application/offset+octet-stream',
      );
    }
    const result = await this.uploads.append(
      principal,
      id,
      nonNegativeInteger(offset, 'Upload-Offset'),
      // The offset+octet-stream parser always yields a Buffer (empty for an empty body).
      request.body as Buffer,
    );
    this.tusHeaders(reply).status(204).header('Upload-Offset', String(result.offset));
    if (result.completed?.nodeId) reply.header('Nexus-Node-Id', result.completed.nodeId);
    if (result.completed?.backupId) reply.header('Nexus-Backup-Id', result.completed.backupId);
    return reply.send();
  }

  @Delete(':id')
  @HttpCode(204)
  async abort(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('tus-resumable') tus: string | undefined,
    @Res() reply: FastifyReply,
  ): Promise<FastifyReply> {
    requireTus(tus);
    await this.uploads.abort(principal.accountId, id);
    return this.tusHeaders(reply).status(204).send();
  }
}
