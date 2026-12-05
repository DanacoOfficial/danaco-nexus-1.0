// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/reports/reports.controller.ts
// Responsibility:   Implements reports.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { parse, QuerySchema } from '../http.js';
import { ServiceTokenGuard } from '../service-auth.js';
import { type CollectRun, type DmarcSummary, ReportsService, type TlsSummary } from './reports.service.js';

const ReportQuery = z.object({
  domain: z.string().min(3).max(253),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
});

/** Aggregate reports about hosted domains: what other mail systems saw of their mail. */
@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dmarc')
  @QuerySchema(ReportQuery)
  dmarc(@Query() query: unknown): Promise<DmarcSummary> {
    const input = parse(ReportQuery, query);
    return this.reports.dmarcSummary(
      input.domain,
      input.from ? new Date(input.from) : undefined,
      input.to ? new Date(input.to) : undefined,
    );
  }

  @Get('tls')
  @QuerySchema(ReportQuery)
  tls(@Query() query: unknown): Promise<TlsSummary> {
    const input = parse(ReportQuery, query);
    return this.reports.tlsSummary(
      input.domain,
      input.from ? new Date(input.from) : undefined,
      input.to ? new Date(input.to) : undefined,
    );
  }

  /** Periodic job: reads new report messages from the report mailboxes. */
  @Post('maintenance/collect')
  @HttpCode(200)
  collect(): Promise<CollectRun> {
    return this.reports.collect();
  }

  @Post('maintenance/purge')
  @HttpCode(200)
  purge(): Promise<{ deleted: number }> {
    return this.reports.purge();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
