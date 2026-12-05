// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/bootstrap.ts
// Responsibility:   Implements bootstrap.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  Controller,
  type DynamicModule,
  Get,
  type INestApplication,
  type LoggerService,
  Module,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TokenVerifier } from './auth.js';
import { LIMITER, PORTAL, PortalController, ProblemFilter, VERIFIER } from './portal.controller.js';
import type { PortalService } from './portal.service.js';
import { RequestLimiter } from './rate-limit.js';

@Controller('health')
export class HealthController {
  @Get()
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}

export interface AdminDependencies {
  portal: PortalService;
  verify: TokenVerifier;
  /** Reverse proxies in front of the API (the gateway): the client address is the entry that many places from the end. */
  trustedProxyHops?: number;
  /** Clock of the request limits, in milliseconds; tests pass their own. */
  clock?: () => number;
}

@Module({})
export class AppModule {
  static register(dependencies: AdminDependencies): DynamicModule {
    return {
      module: AppModule,
      controllers: [PortalController, HealthController],
      providers: [
        { provide: PORTAL, useValue: dependencies.portal },
        { provide: VERIFIER, useValue: dependencies.verify },
        { provide: LIMITER, useValue: new RequestLimiter(dependencies.clock) },
      ],
    };
  }
}

type Write = (line: string) => void;
const stdout: Write = (line) => process.stdout.write(`${line}\n`);

/** Structured JSON lines on stdout; callers must not pass personal data. */
export class JsonLogger implements LoggerService {
  constructor(private readonly write: Write = stdout) {}

  private emit(level: string, message: unknown, context?: unknown): void {
    const fields = typeof message === 'object' && message !== null ? message : { message: String(message) };
    this.write(
      JSON.stringify({
        time: new Date().toISOString(),
        level,
        service: 'admin-api',
        ...(typeof context === 'string' ? { context } : {}),
        ...fields,
      }),
    );
  }

  log(message: unknown, context?: unknown): void {
    this.emit('info', message, context);
  }
  error(message: unknown, _trace?: unknown, context?: unknown): void {
    this.emit('error', message, context);
  }
  warn(message: unknown, context?: unknown): void {
    this.emit('warn', message, context);
  }
  debug(message: unknown, context?: unknown): void {
    this.emit('debug', message, context);
  }
  verbose(message: unknown, context?: unknown): void {
    this.emit('verbose', message, context);
  }
}

export async function createApp(
  dependencies: AdminDependencies,
  logger: LoggerService | false = new JsonLogger(),
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(dependencies), { logger });
  app.useGlobalFilters(
    new ProblemFilter((fields) => {
      if (logger) logger.error(fields, undefined, 'ProblemDetails');
    }),
  );
  app.disable('x-powered-by');
  // Without this the address of every caller behind the gateway is the gateway's own.
  app.set('trust proxy', dependencies.trustedProxyHops ?? 0);
  return app;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
