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
