// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/queue/queue.controller.ts
// Responsibility:   Implements queue.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Delete, Get, HttpCode, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Actor, parse, QuerySchema } from '../http.js';
import { ServiceTokenGuard } from '../service-auth.js';
import { type QueueEntry, QueueService, type QueueSummary } from './queue.service.js';

const QueueQuery = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) });
const QueueId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

@ApiTags('queue')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/queue')
export class QueueController {
  constructor(private readonly queue: QueueService) {}

  @Get()
  @QuerySchema(QueueQuery)
  list(@Query() query: unknown): Promise<QueueEntry[]> {
    return this.queue.list(parse(QueueQuery, query).limit);
  }

  @Get('summary')
  summary(): Promise<QueueSummary> {
    return this.queue.summary();
  }

  @Delete(':id')
  @HttpCode(204)
  cancel(@Param('id') id: string, @Actor() actor: string): Promise<void> {
    return this.queue.cancel(parse(QueueId, id), actor);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
