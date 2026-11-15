// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
const { getDefaultConfig } = require('expo/metro-config');

const NODE_IMPORT_BUILDS = new Set(['openpgp']);

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(
    NODE_IMPORT_BUILDS.has(moduleName)
      ? { ...context, unstable_conditionNames: ['browser', ...context.unstable_conditionNames] }
      : context,
    moduleName,
    platform,
  );

module.exports = config;
