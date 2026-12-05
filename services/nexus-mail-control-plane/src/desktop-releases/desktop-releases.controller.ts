// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/desktop-releases/desktop-releases.controller.ts
// Responsibility:   Implements desktop-releases.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
