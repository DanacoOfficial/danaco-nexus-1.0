import { Controller, Get, Headers, HttpCode, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import type { TraceEvent } from '../database/store.js';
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
