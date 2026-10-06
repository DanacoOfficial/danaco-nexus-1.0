import 'reflect-metadata';
import { createApp, JsonLogger, productionDependencies } from './bootstrap.js';
import { loadConfig, withFileSecrets } from './config.js';

const environment = withFileSecrets(process.env);
const config = loadConfig(environment);
const logger = new JsonLogger();
const app = await createApp(config, productionDependencies(config, environment, logger), logger);
app.enableShutdownHooks();
await app.listen(config.PORT, config.HOST);
