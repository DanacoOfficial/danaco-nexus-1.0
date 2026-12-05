// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/nexus-mail-client/playwright.config.ts
// Responsibility:   Implements playwright.config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/** Addresses and test credentials written by `tests/nexus-mail-client/e2e/stack.sh up`. */
function stackSettings(): Record<string, string> {
  try {
    const lines = readFileSync(new URL('.run/e2e/e2e.env', import.meta.url), 'utf8').split('\n');
    return Object.fromEntries(
      lines
        .filter((line) => line.includes('='))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
    );
  } catch {
    return {};
  }
}

for (const [name, value] of Object.entries(stackSettings())) process.env[name] ??= value;

export default defineConfig({
  testDir: 'tests/nexus-mail-client/e2e',
  // The sign-in E2E without the mail server has its own runner and configuration.
  testIgnore: ['logowanie-home/**'],
  outputDir: '.run/e2e/results',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: '.run/e2e/report', open: 'never' }]],
  use: {
    baseURL: process.env['WEBMAIL_URL'],
    locale: 'pl-PL',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
