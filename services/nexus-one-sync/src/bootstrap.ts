// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/bootstrap.ts
// Responsibility:   Implements bootstrap.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createLogger, createService } from '@nexus/service-kit';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Logger } from 'pino';
import { AppModule } from './app.module.js';
import type { Clock } from './common/clock.js';
import type { AccountConfig } from './config.js';

export interface AccountAppOptions {
  clock?: Clock;
}

export async function createAccountApp(
  config: AccountConfig,
  logger: Logger = createLogger('account-api', config.DANACO_NEXUS_1_REGION, config.LOG_LEVEL),
  options: AccountAppOptions = {},
): Promise<NestFastifyApplication> {
  return createService(AppModule.register(config, logger, options.clock), {
    logger,
    corsOrigins: config.CORS_ORIGINS,
    bodyLimit: 1024 * 1024,
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
