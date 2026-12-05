// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/metro.config.js
// Responsibility:   Implements metro.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
