import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { BodySchema, parse } from '../http.js';
import { RevocationsService } from './revocations.service.js';

const LogoutBody = z.object({ logout_token: z.string().min(20).max(8192) });

/** Registered at Nexus Home as `backchannel_logout_uri`; the signed logout token is the credential. */
@ApiTags('auth')
@Controller('v1/auth')
export class BackchannelController {
  constructor(private readonly revocations: RevocationsService) {}

  @Post('backchannel-logout')
  @HttpCode(200)
  @BodySchema(LogoutBody)
  async logout(@Body() body: unknown): Promise<Record<string, never>> {
    await this.revocations.handle(parse(LogoutBody, body).logout_token);
    return {};
  }
}
