import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Performance measurements on the E2E stack (`pnpm test:perf`); never part of the E2E gate. */
export default defineConfig({
  ...base,
  testDir: 'tests/perf',
  testMatch: '**/*.perf.ts',
  outputDir: '.run/perf/results',
  reporter: [['list']],
});
