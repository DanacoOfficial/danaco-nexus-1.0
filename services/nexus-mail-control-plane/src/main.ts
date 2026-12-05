// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/main.ts
// Responsibility:   Implements main.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import 'reflect-metadata';
import { productionDependencies } from './app.module.js';
import { createApp } from './bootstrap.js';
import { loadConfig } from './config.js';
import { migrate } from './database/database.js';

const config = loadConfig(process.env);
const dependencies = productionDependencies(config);
await migrate(dependencies.pool);
const app = await createApp(config, dependencies);
app.enableShutdownHooks();
await app.listen(config.PORT, config.HOST);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
