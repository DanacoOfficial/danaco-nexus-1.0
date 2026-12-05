// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/main.ts
// Responsibility:   Implements main.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import pg from 'pg';
import { tokenVerifier } from './auth.js';
import { createApp, JsonLogger } from './bootstrap.js';
import { loadConfig } from './config.js';
import { migrate } from './database.js';
import { PortalService } from './portal.service.js';
import { AuditStore, RoleStore } from './stores.js';
import { ControlPlaneClient, HomeClient } from './upstream.js';

const config = loadConfig(process.env);
const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
await migrate(pool);
const portal = new PortalService(
  new RoleStore(pool),
  new AuditStore(pool),
  new ControlPlaneClient(config.CONTROL_PLANE_URL, config.CONTROL_PLANE_TOKEN),
  new HomeClient({ issuer: config.HOME_ISSUER, appKey: config.HOME_APP_KEY }),
  config.PLATFORM_OWNERS,
);
const app = await createApp(
  { portal, verify: tokenVerifier(config), trustedProxyHops: config.TRUSTED_PROXY_HOPS },
  new JsonLogger(),
);
app.enableShutdownHooks();
await app.listen(config.PORT, config.HOST);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
