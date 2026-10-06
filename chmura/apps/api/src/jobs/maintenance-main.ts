import 'reflect-metadata';
import { createLogger } from '@nexus/service-kit';
import { loadCloudConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { NodesService } from '../files/nodes.service.js';
import { runMaintenance } from '../maintenance.js';
import { UploadsService } from '../uploads/uploads.service.js';

/** Kubernetes CronJob entry point: trash retention and expired uploads. */
const config = loadCloudConfig();
const logger = createLogger('cloud-maintenance', config.NEXUS_REGION, config.LOG_LEVEL);
const { createCloudApp } = await import('../bootstrap.js');
const app = await createCloudApp(config, logger);
await app.init();
try {
  const result = await runMaintenance(
    app.get<Database>(DATABASE),
    app.get(NodesService),
    app.get(UploadsService),
  );
  logger.info(result, 'cloud maintenance finished');
} finally {
  await app.close();
}
