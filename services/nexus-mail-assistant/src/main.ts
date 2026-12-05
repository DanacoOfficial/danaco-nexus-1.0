// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/main.ts
// Responsibility:   Implements main.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import { createApp, JsonLogger, productionDependencies } from './bootstrap.js';
import { loadConfig, withFileSecrets } from './config.js';

const environment = withFileSecrets(process.env);
const config = loadConfig(environment);
const logger = new JsonLogger();
const app = await createApp(config, productionDependencies(config, logger), logger);
app.enableShutdownHooks();
await app.listen(config.PORT, config.HOST);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
