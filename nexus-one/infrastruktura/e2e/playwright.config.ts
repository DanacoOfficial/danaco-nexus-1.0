import { defineConfig } from '@playwright/test';

// Runs against a Danaco Nexus stage (staging or the production lobby) with the test account of
// nexus-one/<stage>-konto-testowe.env; nothing is started locally except the Nexus One browser.
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts/,
  timeout: 180_000,
  workers: 1,
  reporter: [['list']],
  use: { trace: 'retain-on-failure' },
});
