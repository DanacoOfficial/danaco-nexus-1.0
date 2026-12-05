// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-update-server/src/main.ts
// Responsibility:   Implements main.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CupSigner } from './cup.js';
import { envSchema, loadReleases, parseCupKeys } from './config.js';
import { fileSink } from './intake.js';
import type { Release } from './omaha.js';
import { createUpdateServer } from './server.js';
import { threatListReader } from './threats.js';

const log = (entry: Record<string, unknown>) =>
  process.stdout.write(`${JSON.stringify({ time: new Date().toISOString(), ...entry })}\n`);

const env = envSchema.parse(process.env);
let releases: readonly Release[] = loadReleases(env.RELEASES_FILE);

process.on('SIGHUP', () => {
  try {
    releases = loadReleases(env.RELEASES_FILE);
    log({ msg: 'releases reloaded', count: releases.length });
  } catch (error) {
    log({ msg: 'releases reload failed, keeping the previous catalog', err: String(error) });
  }
});

const server = createUpdateServer({
  releases: () => releases,
  signer: new CupSigner(parseCupKeys(env.CUP_KEYS)),
  sink: fileSink(env.INTAKE_DIR),
  serverName: env.SERVER_NAME,
  ...(env.THREAT_LIST_FILE ? { threatList: threatListReader(env.THREAT_LIST_FILE) } : {}),
  ...(env.REPO_DIR ? { repoDir: env.REPO_DIR } : {}),
  log,
});
server.listen(env.PORT, env.HOST, () => log({ msg: 'listening', port: env.PORT }));
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
