// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/e2e/wdio.conf.ts
// Responsibility:   Implements wdio.conf.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browser } from '@wdio/globals';
import type { Options } from '@wdio/types';
import { application } from './application.js';

/** WebdriverIO through `tauri-driver` on the `pnpm build:e2e` binary; without a display under `xvfb-run`. */
const cargoDriver = join(homedir(), '.cargo', 'bin', 'tauri-driver');
const driverPath = process.env['TAURI_DRIVER'] ?? (existsSync(cargoDriver) ? cargoDriver : 'tauri-driver');
const port = Number(process.env['DANACO_NEXUS_1_E2E_DRIVER_PORT'] ?? 4444);
let driver: ChildProcess | undefined;

// The app opens addresses with the `xdg-open` of e2e/bin, which records them for the specs.
process.env['PATH'] = `${join(dirname(fileURLToPath(import.meta.url)), 'bin')}:${process.env['PATH'] ?? ''}`;
process.env['DANACO_NEXUS_1_E2E_OPENED'] ??= join(tmpdir(), `nexus-e2e-opened-${String(port)}`);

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
  strictSelectors: false,
  onPrepare: () => {
    driver = spawn(driverPath, ['--port', String(port), '--native-port', String(port + 1)], {
      stdio: [null, process.stdout, process.stderr],
    });
  },
  before: async () => {
    await browser.setWindowSize(1440, 900);
  },
  onComplete: () => {
    driver?.kill();
  },
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
