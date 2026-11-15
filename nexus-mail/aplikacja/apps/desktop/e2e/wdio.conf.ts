// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Options } from '@wdio/types';
import { application } from './application.js';

/** WebdriverIO through `tauri-driver` on the `pnpm build:e2e` binary; without a display under `xvfb-run`. */
const cargoDriver = join(homedir(), '.cargo', 'bin', 'tauri-driver');
const driverPath = process.env['TAURI_DRIVER'] ?? (existsSync(cargoDriver) ? cargoDriver : 'tauri-driver');
const port = Number(process.env['NEXUS_E2E_DRIVER_PORT'] ?? 4444);
let driver: ChildProcess | undefined;

export const config: Options.Testrunner & { capabilities: unknown[] } = {
  runner: 'local',
  hostname: '127.0.0.1',
  port,
  specs: ['./specs/**/*.e2e.ts'],
  maxInstances: 1,
  // WebKitWebDriver refuses a session that asks for a browser name; the session reports `wry` itself.
  capabilities: [{ 'tauri:options': { application } }],
  reporters: ['spec'],
  framework: 'mocha',
  mochaOpts: { ui: 'bdd', timeout: 60_000 },
  logLevel: 'warn',
  onPrepare: () => {
    driver = spawn(driverPath, ['--port', String(port), '--native-port', String(port + 1)], {
      stdio: [null, process.stdout, process.stderr],
    });
  },
  onComplete: () => {
    driver?.kill();
  },
};
