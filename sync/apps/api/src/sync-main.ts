import 'reflect-metadata';
import { startTelemetry } from '@nexus/service-kit';
import { loadAccountConfig } from './config.js';

const config = loadAccountConfig();
startTelemetry('nexus-sync', config.OTEL_EXPORTER_OTLP_ENDPOINT, config.NEXUS_REGION);
const { createSyncApp } = await import('./sync/sync.module.js');
const app = await createSyncApp(config);
await app.listen({ host: config.HOST, port: config.SYNC_PORT });
