import 'reflect-metadata';
import { startTelemetry } from '@nexus/service-kit';
import { loadCloudConfig } from './config.js';

const config = loadCloudConfig();
startTelemetry('nexus-cloud-api', config.OTEL_EXPORTER_OTLP_ENDPOINT, config.NEXUS_REGION);
const { createCloudApp } = await import('./bootstrap.js');
const { ScanService } = await import('./scan/scan.service.js');
const app = await createCloudApp(config);
await app.listen({ host: config.HOST, port: config.PORT });
// Scans left pending by a stopped replica are picked up again.
const scans = app.get(ScanService);
setInterval(() => void scans.sweep(), 60_000).unref();
