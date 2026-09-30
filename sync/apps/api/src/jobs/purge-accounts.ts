import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { createLogger } from '@nexus/service-kit';
import { AppModule } from '../app.module.js';
import { loadAccountConfig } from '../config.js';
import { PrivacyService } from '../privacy/privacy.service.js';

/** Kubernetes CronJob entry point: erases accounts whose deletion grace period ended. */
const config = loadAccountConfig();
const logger = createLogger('account-purge', config.NEXUS_REGION, config.LOG_LEVEL);
const context = await NestFactory.createApplicationContext(AppModule.register(config, logger), {
  logger: false,
});
try {
  const result = await context.get(PrivacyService).purgeDue();
  logger.info(result, 'account purge finished');
  process.exitCode = result.failed > 0 ? 1 : 0;
} finally {
  await context.close();
}
