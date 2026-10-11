import { Controller, Get, Param, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { DesktopReleasesService, type UpdateAnswer } from './desktop-releases.service.js';

/** `/desktop-releases/{{target}}-{{arch}}/{{current_version}}`, the address the desktop app asks for updates. */
@ApiExcludeController()
@Controller('desktop-releases')
export class DesktopReleasesController {
  constructor(private readonly releases: DesktopReleasesService) {}

  @Get(':platform/:version')
  async check(
    @Param('platform') platform: string,
    @Param('version') version: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UpdateAnswer | undefined> {
    response.setHeader('cache-control', 'no-cache');
    const answer = await this.releases.check(platform, version);
    if (answer === null) {
      response.status(204);
      return undefined;
    }
    return answer;
  }
}
