// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/bootstrap.ts
// Responsibility:   Implements bootstrap.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { INestApplication, LoggerService } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, type AssistantDependencies } from './app.module.js';
import { tokenVerifier } from './auth.js';
import type { AppConfig } from './config.js';
import { NexusAssistantClient } from './nexus-assistant.js';
import { ProblemFilter } from './problem.js';
import { RateLimiter } from './rate-limit.js';

type Write = (line: string) => void;

const stdout: Write = (line) => process.stdout.write(`${line}\n`);

/** Structured JSON lines on stdout; callers must not pass message content or personal data. */
export class JsonLogger implements LoggerService {
  constructor(private readonly write: Write = stdout) {}

  emit(level: string, message: unknown, context?: unknown): void {
    const fields = typeof message === 'object' && message !== null ? message : { message: String(message) };
    this.write(
      JSON.stringify({
        time: new Date().toISOString(),
        level,
        service: 'assistant',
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

export function productionDependencies(config: AppConfig, logger: JsonLogger): AssistantDependencies {
  return {
    assistant: new NexusAssistantClient({
      baseUrl: config.DANACO_NEXUS_1_API_URL,
      timeoutMs: config.DANACO_NEXUS_1_ASSISTANT_TIMEOUT_MS,
    }),
    limiter: new RateLimiter(config.RATE_LIMIT_BURST, config.RATE_LIMIT_PER_MINUTE),
    verify: tokenVerifier(config),
    log: (event) => {
      logger.log(event);
    },
  };
}

export async function createApp(
  config: AppConfig,
  dependencies: AssistantDependencies,
  logger: LoggerService | false = new JsonLogger(),
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config, dependencies), {
    logger,
    bodyParser: false,
  });
  app.useBodyParser('json', { limit: '2mb' });
  app.useGlobalFilters(new ProblemFilter());
  app.disable('x-powered-by');
  return app;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
