// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/wkd/wkd.controller.ts
// Responsibility:   Implements wkd.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Put,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeController, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { hostOf } from '../discovery/discovery.service.js';
import { BodySchema, parse } from '../http.js';
import { Subject, UserTokenGuard } from '../service-auth.js';
import { type PublishedKey, WkdService } from './wkd.service.js';

const KeySchema = z.object({ key: z.base64().min(44).max(360_000) });

/** Keys of the signed-in person, published in the directory of the domain of their mailbox (ADR-0078). */
@ApiTags('openpgp')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/openpgp-keys')
export class MyOpenPgpKeysController {
  constructor(private readonly wkd: WkdService) {}

  @Get()
  list(@Subject() subject: string): Promise<PublishedKey[]> {
    return this.wkd.list(subject);
  }

  /** Publishes (or replaces) the public key of an address of the person; the body holds the binary key in base64. */
  @Put(':address')
  @BodySchema(KeySchema)
  publish(
    @Param('address') address: string,
    @Body() body: unknown,
    @Subject() subject: string,
  ): Promise<PublishedKey> {
    return this.wkd.publish(subject, address, parse(KeySchema, body).key);
  }

  @Delete(':address')
  @HttpCode(204)
  remove(@Param('address') address: string, @Subject() subject: string): Promise<void> {
    return this.wkd.remove(subject, address);
  }
}

/**
 * Web Key Directory, advanced method (draft-koch-openpgp-webkey-service): the public files at
 * `https://openpgpkey.<domain>/.well-known/openpgpkey/<domain>/`. The gateway forwards only these two paths.
 */
@ApiExcludeController()
@Controller('.well-known/openpgpkey')
export class WebKeyDirectoryController {
  constructor(private readonly wkd: WkdService) {}

  /** An empty policy file announces that the directory is served (the submission protocol is not offered). */
  @Get(':domain/policy')
  policy(@Res({ passthrough: true }) response: Response): string {
    response.type('text/plain').set({ 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' });
    return '';
  }

  @Get(':domain/hu/:hash')
  @ApiProduces('application/octet-stream')
  async key(
    @Headers('host') host: string | undefined,
    @Param('domain') domain: string,
    @Param('hash') hash: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const key = await this.wkd.lookup(hostOf(host), domain, hash);
    response
      .type('application/octet-stream')
      .set({ 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=300' });
    // The key goes out as the bytes of the file; a Buffer returned as is would be serialized to JSON.
    return new StreamableFile(key, { type: 'application/octet-stream' });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
