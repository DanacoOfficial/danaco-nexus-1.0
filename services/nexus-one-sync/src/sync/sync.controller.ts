// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/sync/sync.controller.ts
// Responsibility:   Implements sync.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { fromBinary, toBinary } from '@bufbuild/protobuf';
import { Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import {
  CurrentPrincipal,
  RequireScopes,
  ValidationError,
  type Principal,
} from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { gunzipSync } from 'node:zlib';
import {
  ClientToServerMessageSchema,
  ClientToServerResponseSchema,
} from '../proto/generated/components/sync/protocol/sync_pb.js';
import { SyncService } from './sync.service.js';

/** OAuth scope Chromium requests for Sync (GaiaConstants::kChromeSyncOAuth2Scope). */
export const SYNC_SCOPE = 'https://www.googleapis.com/auth/chromesync';
/** Largest ClientToServerMessage, compressed or not (a gzip bomb must not exhaust memory). */
export const SYNC_BODY_LIMIT = 16 * 1024 * 1024;

/** Chromium posts protobuf to "<sync_url>/command/" (url_translator.cc); not part of OpenAPI. */
@ApiExcludeController()
@RequireScopes(SYNC_SCOPE)
@Controller('chrome-sync')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Post('command')
  @HttpCode(200)
  async command(
    @CurrentPrincipal() principal: Principal,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    let message;
    try {
      // Chromium gzips every request body (components/sync/engine/net/http_bridge.cc).
      const body = request.body as Buffer;
      const bytes =
        request.headers['content-encoding'] === 'gzip'
          ? gunzipSync(body, { maxOutputLength: SYNC_BODY_LIMIT })
          : body;
      message = fromBinary(ClientToServerMessageSchema, bytes);
    } catch {
      throw new ValidationError([{ pointer: '', detail: 'Body is not a ClientToServerMessage' }]);
    }
    const response = await this.sync.handle(principal.accountId, message);
    void reply.header('content-type', 'application/octet-stream');
    return Buffer.from(toBinary(ClientToServerResponseSchema, response));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
