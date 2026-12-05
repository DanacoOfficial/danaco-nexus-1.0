// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/e2e/login-home/playwright.config.ts
// Responsibility:   Implements playwright.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { defineConfig, devices } from '@playwright/test';

const data = process.env['E2E_DANE'];
if (!data) throw new Error('Uruchom testy przez tests/e2e/login-home/run.sh (ustawia E2E_DANE).');

/** Sign-in E2E with a Nexus Home account (uruchom.sh starts every service and removes them after). */
export default defineConfig({
  testDir: '.',
  outputDir: `${data}/wyniki`,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { locale: 'pl-PL', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
