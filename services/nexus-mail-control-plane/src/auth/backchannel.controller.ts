// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/auth/backchannel.controller.ts
// Responsibility:   Implements backchannel.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
