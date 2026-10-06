import 'reflect-metadata';
import { startTelemetry } from '@nexus/service-kit';
import { loadAssistantConfig } from './config.js';

const config = loadAssistantConfig();
startTelemetry('nexus-assistant-api', config.OTEL_EXPORTER_OTLP_ENDPOINT, config.NEXUS_REGION);
const { createAssistantApp } = await import('./bootstrap.js');
const { ConversationsService } = await import('./conversations/conversations.service.js');
const app = await createAssistantApp(config);
await app.listen({ host: config.HOST, port: config.PORT });
// Deleted conversations are purged after 30 days; any replica may run the idempotent sweep.
const conversations = app.get(ConversationsService);
setInterval(
  () =>
    void conversations.purgeDeleted(new Date(Date.now() - 30 * 86_400_000)).catch(() => undefined),
  3_600_000,
).unref();
