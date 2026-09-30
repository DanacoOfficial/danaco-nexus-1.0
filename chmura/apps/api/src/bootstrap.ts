import { createLogger, createService } from '@nexus/service-kit';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Logger } from 'pino';
import { AppModule, type CloudModuleOptions } from './app.module.js';
import type { CloudConfig } from './config.js';
import { MAX_AVATAR_BYTES } from './internal/internal.controller.js';

export async function createCloudApp(
  config: CloudConfig,
  logger: Logger = createLogger('cloud-api', config.NEXUS_REGION, config.LOG_LEVEL),
  options: CloudModuleOptions = {},
): Promise<NestFastifyApplication> {
  const app = await createService(AppModule.register(config, logger, options), {
    logger,
    corsOrigins: config.CORS_ORIGINS,
  });
  const fastify = app.getHttpAdapter().getInstance();
  const raw = (_request: unknown, body: Buffer, done: (error: null, body: Buffer) => void) =>
    done(null, body);
  // tus PATCH bodies are raw bytes, bounded by the chunk limit; avatars come from Nexus Account.
  fastify.addContentTypeParser(
    'application/offset+octet-stream',
    { parseAs: 'buffer', bodyLimit: config.UPLOAD_CHUNK_LIMIT_BYTES },
    raw,
  );
  // Whole-file replacement through an "edit" share link.
  fastify.addContentTypeParser(
    'application/octet-stream',
    { parseAs: 'buffer', bodyLimit: config.UPLOAD_CHUNK_LIMIT_BYTES },
    raw,
  );
  fastify.addContentTypeParser(
    ['image/webp', 'image/png', 'image/jpeg'],
    { parseAs: 'buffer', bodyLimit: MAX_AVATAR_BYTES },
    raw,
  );
  return app;
}
