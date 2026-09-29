import cookie from '@fastify/cookie';
import { createLogger, createService } from '@nexus/service-kit';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Logger } from 'pino';
import { AppModule } from './app.module.js';
import type { Clock } from './common/clock.js';
import type { AccountConfig } from './config.js';

export async function createAccountApp(
  config: AccountConfig,
  logger: Logger = createLogger('account-api', config.NEXUS_REGION, config.LOG_LEVEL),
  clock?: Clock,
): Promise<NestFastifyApplication> {
  const app = await createService(AppModule.register(config, logger, clock), {
    logger,
    corsOrigins: config.CORS_ORIGINS,
    bodyLimit: 6 * 1024 * 1024,
  });
  await app.register(cookie as never);
  return app;
}
