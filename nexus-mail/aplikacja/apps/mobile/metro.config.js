// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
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
