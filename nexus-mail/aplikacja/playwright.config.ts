import { readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/** Settings written by `tests/e2e/stack.sh up`; defaults match the development ports. */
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

const settings = stackSettings();
process.env['WEBMAIL_URL'] ??= settings['WEBMAIL_URL'] ?? 'http://127.0.0.1:13100';
process.env['ACCOUNTS_URL'] ??= settings['ACCOUNTS_URL'] ?? 'http://127.0.0.1:13001';
process.env['ACCOUNT_CENTER_URL'] ??= settings['ACCOUNT_CENTER_URL'] ?? 'http://127.0.0.1:13101';
process.env['MAILPIT_URL'] ??= settings['MAILPIT_URL'] ?? 'http://127.0.0.1:18025';

export default defineConfig({
  testDir: 'tests/e2e',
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
