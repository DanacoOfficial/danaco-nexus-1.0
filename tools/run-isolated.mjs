#!/usr/bin/env node
// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/run-isolated.mjs
// Responsibility:   Runs a command with its own TMPDIR and removes that directory after the command ends.
// Dependencies:     node
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Użycie: node tools/run-isolated.mjs <polecenie> [argumenty…]
// Przeglądarka Playwright zapisuje profil i artefakty w katalogu tymczasowym; po przebiegu (także nieudanym
// starcie przeglądarki) katalog znika, więc przebieg testów nie zostawia śladów w TMPDIR.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error('run-isolated: brak polecenia');
  process.exit(2);
}
const directory = mkdtempSync(join(tmpdir(), 'nx-run-'));
let status = 1;
try {
  const result = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, TMPDIR: directory } });
  status = result.status ?? 1;
} finally {
  rmSync(directory, { recursive: true, force: true });
}
process.exit(status);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
