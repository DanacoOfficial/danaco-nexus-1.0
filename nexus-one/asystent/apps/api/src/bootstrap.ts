import { createLogger, createService } from '@nexus/service-kit';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Logger } from 'pino';
import { AppModule, type AssistantModuleOptions } from './app.module.js';
import type { AssistantConfig } from './config.js';
import { DOCUMENT_TYPES, MAX_DOCUMENT_BYTES } from './documents/extract.js';

export async function createAssistantApp(
  config: AssistantConfig,
  logger: Logger = createLogger('assistant-api', config.NEXUS_REGION, config.LOG_LEVEL),
  options: AssistantModuleOptions = {},
): Promise<NestFastifyApplication> {
  const app = await createService(AppModule.register(config, logger, options), {
    logger,
    corsOrigins: config.CORS_ORIGINS,
  });
  // Documents for analysis arrive as raw bytes of their own media type; text is decoded strictly
  // as UTF-8 later, so Fastify's lenient text parser is replaced.
  const fastify = app.getHttpAdapter().getInstance();
  fastify.removeContentTypeParser('text/plain');
  fastify.addContentTypeParser(
    Object.keys(DOCUMENT_TYPES),
    { parseAs: 'buffer', bodyLimit: MAX_DOCUMENT_BYTES },
    (_request: unknown, body: Buffer, done: (error: null, body: Buffer) => void) =>
      done(null, body),
  );
  return app;
}
