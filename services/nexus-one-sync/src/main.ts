// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import 'reflect-metadata';
import { startTelemetry } from '@nexus/service-kit';
import { loadAccountConfig, requireHomeAppKey } from './config.js';

const config = loadAccountConfig();
requireHomeAppKey(config);
startTelemetry('nexus-account-api', config.OTEL_EXPORTER_OTLP_ENDPOINT, config.NEXUS_REGION);
const { createAccountApp } = await import('./bootstrap.js');
const app = await createAccountApp(config);
await app.listen({ host: config.HOST, port: config.PORT });
