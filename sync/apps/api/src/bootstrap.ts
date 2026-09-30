import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import { createLogger, createService } from '@nexus/service-kit';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Logger } from 'pino';
import { AppModule } from './app.module.js';
import type { Clock } from './common/clock.js';
import type { AccountConfig } from './config.js';
import type { TxtResolver } from './identity/organizations.service.js';

export interface AccountAppOptions {
  clock?: Clock;
  /** DNS TXT lookup used for organisation domain verification. */
  txtResolver?: TxtResolver;
}

export async function createAccountApp(
  config: AccountConfig,
  logger: Logger = createLogger('account-api', config.NEXUS_REGION, config.LOG_LEVEL),
  options: AccountAppOptions = {},
): Promise<NestFastifyApplication> {
  const app = await createService(
    AppModule.register(config, logger, options.clock, options.txtResolver),
    {
      logger,
      corsOrigins: config.CORS_ORIGINS,
      bodyLimit: 6 * 1024 * 1024,
      // Payment webhooks are verified against the exact bytes received.
      rawBody: true,
    },
  );
  await app.register(cookie as never);
  await app.register(multipart as never, {
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5 },
  });
  return app;
}
