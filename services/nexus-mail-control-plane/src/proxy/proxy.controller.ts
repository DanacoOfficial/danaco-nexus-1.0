// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/proxy/proxy.controller.ts
// Responsibility:   Implements proxy.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { parse, QuerySchema } from '../http.js';
import { UserTokenGuard } from '../service-auth.js';
import { type ProxiedDocument, ProxyService } from './proxy.service.js';

const AddressQuery = z.object({ url: z.string().min(8).max(2048) });

function send(response: Response, document: ProxiedDocument): Buffer {
  response.set({
    'content-type': document.contentType,
    'cache-control': `private, max-age=${document.cacheSeconds}`,
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'",
  });
  return document.body;
}

/** Remote content for the native clients, which have no webmail server of their own to fetch it (ADR-0077). */
@ApiTags('proxy')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/proxy')
export class MyProxyController {
  constructor(private readonly proxy: ProxyService) {}

  /** A remote image of a message, for a person who allowed remote images. */
  @Get('image')
  @QuerySchema(AddressQuery)
  @ApiProduces('image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif')
  async image(@Query() query: unknown, @Res({ passthrough: true }) response: Response): Promise<Buffer> {
    return send(response, await this.proxy.image(parse(AddressQuery, query).url));
  }

  /** A calendar published on the web (`webcal:` or `https:`), for the person's subscriptions. */
  @Get('calendar-feed')
  @QuerySchema(AddressQuery)
  @ApiProduces('text/calendar')
  async calendarFeed(
    @Query() query: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Buffer> {
    return send(response, await this.proxy.calendarFeed(parse(AddressQuery, query).url));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
