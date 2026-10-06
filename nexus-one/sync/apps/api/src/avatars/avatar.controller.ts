// Augments FastifyRequest with multipart support.
import type {} from '@fastify/multipart';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  CurrentPrincipal,
  Public,
  RequireScopes,
  ValidationError,
  type Principal,
} from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { RateLimit } from '../common/rate-limit.guard.js';
import { AvatarService, MAX_AVATAR_BYTES } from './avatar.service.js';

@ApiTags('me')
@Controller()
export class AvatarController {
  constructor(private readonly avatars: AvatarService) {}

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Put('v1/me/avatar')
  @ApiConsumes('multipart/form-data')
  @RateLimit({ name: 'avatar', limit: 20, windowSeconds: 3600 })
  @ApiProblems(401, 413, 422, 429, 502)
  async upload(@CurrentPrincipal() principal: Principal, @Req() request: FastifyRequest) {
    const file = await request.file({ limits: { fileSize: MAX_AVATAR_BYTES, files: 1 } });
    if (!file)
      throw new ValidationError([
        { pointer: '/file', detail: 'Attach an image in the "file" field' },
      ]);
    const buffer = await file.toBuffer().catch(() => {
      throw new ValidationError([{ pointer: '/file', detail: 'Image must be at most 5 MB' }]);
    });
    return this.avatars.upload(principal.accountId, buffer);
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Delete('v1/me/avatar')
  @HttpCode(204)
  async remove(@CurrentPrincipal() principal: Principal) {
    await this.avatars.remove(principal.accountId);
  }

  /** Stable avatar URL (used as the "picture" claim); redirects to the current image in Cloud. */
  @Public()
  @Get('v1/avatars/:accountId')
  async show(
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Res() reply: FastifyReply,
  ) {
    return reply
      .status(302)
      .header('Cache-Control', 'public, max-age=300')
      .header('Location', await this.avatars.publicUrl(accountId))
      .send();
  }

  /**
   * The same URL with a Google-style size segment (`s256-c-ns`), which Chromium's account
   * fetcher inserts before the last path component; the stored avatar is already 512 px.
   */
  @Public()
  @Get('v1/avatars/:options/:accountId')
  async showSized(
    @Param('options') options: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Res() reply: FastifyReply,
  ) {
    if (!/^s\d{1,4}(-[a-z]{1,4})*$/.test(options))
      throw new ValidationError([{ pointer: '/options', detail: 'Unknown size options' }]);
    return this.show(accountId, reply);
  }
}
