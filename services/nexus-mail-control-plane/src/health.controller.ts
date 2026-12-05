// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/health.controller.ts
// Responsibility:   Implements health.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { SQL_POOL, type SqlPool } from './database/database.js';
import { DomainProblem } from './problem.js';
import { STALWART } from './tokens.js';

/** Liveness answers without dependencies; readiness requires the database and the mail server. */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @Inject(SQL_POOL) private readonly db: SqlPool,
    @Inject(STALWART) private readonly stalwart: StalwartAdminClient,
  ) {}

  @Get('live')
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready(): Promise<{ status: 'ok'; database: 'ok'; mailServer: 'ok' }> {
    const failed: string[] = [];
    await this.db.query('SELECT 1').catch(() => failed.push('database'));
    await this.stalwart.listDomains().catch(() => failed.push('mail-server'));
    if (failed.length > 0) {
      throw new DomainProblem(503, 'not-ready', 'Dependencies unavailable', undefined, { failed });
    }
    return { status: 'ok', database: 'ok', mailServer: 'ok' };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
