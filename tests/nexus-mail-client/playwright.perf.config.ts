// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/playwright.perf.config.ts
// Responsibility:   Implements playwright.perf.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Performance measurements on the E2E stack (`pnpm test:perf`); never part of the E2E gate. */
export default defineConfig({
  ...base,
  testDir: 'tests/nexus-mail-client/perf',
  testMatch: '**/*.perf.ts',
  outputDir: '.run/perf/results',
  reporter: [['list']],
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
