import { defineConfig, devices } from '@playwright/test';

// Runs against a started compose stack (infrastruktura/compose, service `portal` on :8443).
export default defineConfig({
  testDir: '.',
  timeout: 180_000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.NEXUS_PORTAL ?? 'http://localhost:8443',
    trace: 'retain-on-failure',
    locale: 'en-US',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
