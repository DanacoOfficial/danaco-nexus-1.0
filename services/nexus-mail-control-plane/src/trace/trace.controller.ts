// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/trace/trace.controller.ts
// Responsibility:   Implements trace.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Get, Headers, HttpCode, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import type { SecurityEvent, TraceEvent } from '../database/store.js';
import { Actor, parse, QuerySchema } from '../http.js';
import { DomainProblem } from '../problem.js';
import { ServiceTokenGuard } from '../service-auth.js';
import { TraceService } from './trace.service.js';

const TraceQuerySchema = z
  .object({
    messageId: z.string().min(1).max(500).optional(),
    address: z.email().optional(),
    from: z.iso.datetime({ offset: true }),
    to: z.iso.datetime({ offset: true }),
    limit: z.coerce.number().int().min(1).max(1000).default(200),
  })
  .refine((query) => query.messageId !== undefined || query.address !== undefined, {
    message: 'messageId or address is required',
  });

const SecurityEventsQuerySchema = z.object({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
  remoteIp: z.string().min(2).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});

@ApiTags('trace')
@Controller()
export class TraceController {
  constructor(private readonly trace: TraceService) {}

  /** Stalwart webhook; authenticated by the HMAC signature of the raw body, not by a service token. */
  @Post('internal/webhooks/stalwart')
  @HttpCode(200)
  @ApiExcludeEndpoint()
  ingest(
    @Req() request: Request & { rawBody?: Buffer },
    @Headers('x-signature') signature: string | undefined,
  ): Promise<{ accepted: number }> {
    if (!request.rawBody) throw new DomainProblem(400, 'invalid-payload', 'Webhook body missing');
    return this.trace.ingest(request.rawBody, signature);
  }

  /** Periodic job (maintenance.sh): drops trace events older than TRACE_RETENTION_DAYS (ADR-0019). */
  @Post('v1/trace/maintenance/purge')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(ServiceTokenGuard)
  async purge(): Promise<{ deleted: number }> {
    return { deleted: await this.trace.purge() };
  }

  /** Sign-in failures and bans reported by the mail server (ADR-0093). */
  @Get('v1/security-events')
  @ApiBearerAuth()
  @UseGuards(ServiceTokenGuard)
  @QuerySchema(SecurityEventsQuerySchema)
  async securityEvents(@Query() query: unknown, @Actor() actor: string): Promise<SecurityEvent[]> {
    const input = parse(SecurityEventsQuerySchema, query);
    return this.trace.securityEvents(
      {
        from: new Date(input.from),
        to: new Date(input.to),
        limit: input.limit,
        ...(input.remoteIp ? { remoteIp: input.remoteIp } : {}),
      },
      actor,
    );
  }

  @Get('v1/trace')
  @ApiBearerAuth()
  @UseGuards(ServiceTokenGuard)
  @QuerySchema(TraceQuerySchema)
  async search(@Query() query: unknown, @Actor() actor: string): Promise<TraceEvent[]> {
    const input = parse(TraceQuerySchema, query);
    return this.trace.search(
      {
        from: new Date(input.from),
        to: new Date(input.to),
        limit: input.limit,
        ...(input.messageId ? { messageId: input.messageId } : {}),
        ...(input.address ? { address: input.address.toLowerCase() } : {}),
      },
      actor,
    );
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
