// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/sync-main.ts
// Responsibility:   Implements sync-main.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import { startTelemetry } from '@nexus/service-kit';
import { loadAccountConfig } from './config.js';

const config = loadAccountConfig();
startTelemetry('nexus-sync', config.OTEL_EXPORTER_OTLP_ENDPOINT, config.DANACO_NEXUS_1_REGION);
const { createSyncApp } = await import('./sync/sync.module.js');
const app = await createSyncApp(config);
await app.listen({ host: config.HOST, port: config.SYNC_PORT });

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
