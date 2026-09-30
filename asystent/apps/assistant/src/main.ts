import 'reflect-metadata';
import { createApp, JsonLogger, productionDependencies } from './bootstrap.js';
import { loadConfig } from './config.js';

const config = loadConfig(process.env);
const logger = new JsonLogger();
const app = await createApp(config, productionDependencies(config, process.env, logger), logger);
app.enableShutdownHooks();
await app.listen(config.PORT, config.HOST);
