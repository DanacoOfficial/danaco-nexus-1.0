// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/audit.controller.ts
// Responsibility:   Implements audit.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ControlPlaneStore } from './database/store.js';
import { parse, QuerySchema } from './http.js';
import { ServiceTokenGuard } from './service-auth.js';

const AuditQuery = z.object({
  limit: z.coerce.number().int().min(1).max(500).default(100),
  before: z.coerce.number().int().positive().optional(),
});

/** Administrator audit trail, newest first; `before` pages backwards by entry id. */
@ApiTags('audit')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/audit')
export class AuditController {
  constructor(private readonly store: ControlPlaneStore) {}

  @Get()
  @QuerySchema(AuditQuery)
  async list(@Query() query: unknown): Promise<
    {
      id: number;
      at: string;
      actor: string;
      action: string;
      target: string;
      details: Record<string, unknown>;
    }[]
  > {
    const input = parse(AuditQuery, query);
    const entries = await this.store.auditLog(input.limit, input.before);
    return entries.map((entry) => ({ ...entry, at: entry.at.toISOString() }));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
