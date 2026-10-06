import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Redis } from 'ioredis';
import { sql, type Kysely } from 'kysely';
import { AppModule, type AppOverrides } from './app.module.js';
import { type AppConfig, withFileSecrets } from './config/config.js';
import { DATABASE, migrateToLatest } from './database/database.js';
import type { Database } from './database/schema.js';
import { HealthService } from './health/health.service.js';
import { ClientsService, loadClientDefinitions } from './oidc/clients.service.js';
import { ProviderHost } from './oidc/provider-host.service.js';
import { PrivacyService } from './account/privacy.service.js';
import { VALKEY } from './rate-limit/rate-limit.service.js';

const DELETION_SWEEP_MS = 3_600_000;

/**
 * Builds the application: migrations, OIDC clients, provider mount under `/oidc`, security headers,
 * proxy trust and the hourly sweep of accounts whose deletion grace period ended.
 */
export async function createApp(
  config: AppConfig,
  overrides: AppOverrides = {},
  environment: NodeJS.ProcessEnv = process.env,
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config, overrides), {
    bufferLogs: true,
    logger: ['error', 'warn', 'log'],
  });
  app.set('trust proxy', config.TRUSTED_PROXIES);
  app.disable('x-powered-by');
  app.enableShutdownHooks();

  const db = app.get<Kysely<Database>>(DATABASE);
  const valkey = app.get<Redis>(VALKEY);
  await migrateToLatest(db);
  // Client secrets may come from container secret files too (`NAME_FILE`).
  await app
    .get(ClientsService)
    .synchronize(loadClientDefinitions(config.OIDC_CLIENTS_FILE, withFileSecrets(environment)));
  const host = app.get(ProviderHost);
  await host.start();

  const health = app.get(HealthService);
  health.register('database', async () => (await sql`SELECT 1 AS ok`.execute(db)).rows.length === 1);
  health.register('valkey', async () => {
    await valkey.ping();
    return true;
  });

  app.use(
    (_request: unknown, response: { setHeader: (name: string, value: string) => void }, next: () => void) => {
      response.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('X-Frame-Options', 'DENY');
      response.setHeader('Referrer-Policy', 'no-referrer');
      response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      next();
    },
  );
  app.use('/oidc', host.middleware());

  const sweep = scheduleDeletionSweep(app.get(PrivacyService), DELETION_SWEEP_MS);
  app.getHttpServer().on('close', () => {
    clearInterval(sweep);
  });
  return app;
}

/** Runs the deletion job periodically; a failed run is retried on the next tick, never crashes the process. */
export function scheduleDeletionSweep(
  privacy: Pick<PrivacyService, 'processDueDeletions'>,
  intervalMs: number,
): NodeJS.Timeout {
  const timer = setInterval(() => {
    void privacy.processDueDeletions().catch(() => undefined);
  }, intervalMs);
  timer.unref();
  return timer;
}
