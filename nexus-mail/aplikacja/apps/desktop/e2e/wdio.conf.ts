import { type ChildProcess, spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Options } from '@wdio/types';

/**
 * End-to-end tests of the desktop app through WebDriver: `tauri-driver` starts the release binary
 * (`pnpm build:e2e`: a build that also allows the loopback addresses of the development stack) and talks to WebKitWebDriver. On a machine without a
 * display run them under `xvfb-run`. Specs that need the Nexus servers read `NEXUS_E2E_*` (see `specs/mailbox.e2e.ts`).
 */
const application = resolve(import.meta.dirname, '../src-tauri/target/release/nexus-mail-desktop');
const driverPath = process.env['TAURI_DRIVER'] ?? join(homedir(), '.cargo', 'bin', 'tauri-driver');
let driver: ChildProcess | undefined;

export const config: Options.Testrunner & { capabilities: unknown[] } = {
  runner: 'local',
  hostname: '127.0.0.1',
  port: 4444,
  specs: ['./specs/**/*.e2e.ts'],
  maxInstances: 1,
  capabilities: [{ browserName: 'wry', 'tauri:options': { application } }],
  reporters: ['spec'],
  framework: 'mocha',
  mochaOpts: { ui: 'bdd', timeout: 60_000 },
  logLevel: 'warn',
  onPrepare: () => {
    driver = spawn(driverPath, [], { stdio: [null, process.stdout, process.stderr] });
  },
  onComplete: () => {
    driver?.kill();
  },
};
