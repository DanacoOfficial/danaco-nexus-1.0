import 'reflect-metadata';
import { startTelemetry } from '@nexus/service-kit';
import { loadAccountConfig } from './config.js';

const config = loadAccountConfig();
startTelemetry('nexus-account-api', config.OTEL_EXPORTER_OTLP_ENDPOINT, config.NEXUS_REGION);
const { createAccountApp } = await import('./bootstrap.js');
const app = await createAccountApp(config);
await app.listen({ host: config.HOST, port: config.PORT });
