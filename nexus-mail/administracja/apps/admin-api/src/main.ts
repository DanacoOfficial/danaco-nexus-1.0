import 'reflect-metadata';
import pg from 'pg';
import { tokenVerifier } from './auth.js';
import { createApp, JsonLogger } from './bootstrap.js';
import { loadConfig } from './config.js';
import { migrate } from './database.js';
import { PortalService } from './portal.service.js';
import { AuditStore, RoleStore } from './stores.js';
import { AccountsClient, ControlPlaneClient } from './upstream.js';

const config = loadConfig(process.env);
const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
await migrate(pool);
const portal = new PortalService(
  new RoleStore(pool),
  new AuditStore(pool),
  new ControlPlaneClient(config.CONTROL_PLANE_URL, config.CONTROL_PLANE_TOKEN),
  new AccountsClient({
    baseUrl: config.ACCOUNTS_URL,
    clientId: config.SERVICE_CLIENT_ID,
    clientSecret: config.SERVICE_CLIENT_SECRET,
  }),
);
const app = await createApp({ portal, verify: tokenVerifier(config) }, new JsonLogger());
app.enableShutdownHooks();
await app.listen(config.PORT, config.HOST);
