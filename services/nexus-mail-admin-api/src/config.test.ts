// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-admin-api/src/config.test.ts
// Responsibility:   Implements config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { loadConfig, withFileSecrets } from './config.js';

describe('withFileSecrets', () => {
  it('reads NAME from NAME_FILE unless NAME is set', () => {
    const read = (path: string) => (path === '/run/secrets/token' ? `${'t'.repeat(32)}\n` : 'other');
    expect(
      withFileSecrets(
        {
          CONTROL_PLANE_TOKEN_FILE: '/run/secrets/token',
          HOME_APP_KEY: 'set',
          HOME_APP_KEY_FILE: '/x',
          EMPTY_FILE: '',
        },
        read,
      ),
    ).toMatchObject({ CONTROL_PLANE_TOKEN: 't'.repeat(32), HOME_APP_KEY: 'set' });
  });

  it('loads the configuration with secrets from real files', () => {
    const directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    onTestFinished(() => {
      rmSync(directory, { recursive: true, force: true });
    });
    writeFileSync(join(directory, 'db'), 'postgres://u:p@127.0.0.1:15432/admin\n');
    writeFileSync(join(directory, 'key'), `nxa_${'k'.repeat(43)}\n`);
    const config = loadConfig({
      DATABASE_URL_FILE: join(directory, 'db'),
      HOME_ISSUER: 'https://home.example.com',
      HOME_APP_KEY_FILE: join(directory, 'key'),
      CONTROL_PLANE_URL: 'http://127.0.0.1:13002',
      CONTROL_PLANE_TOKEN: 't'.repeat(32),
    });
    expect(config).toMatchObject({
      DATABASE_URL: 'postgres://u:p@127.0.0.1:15432/admin',
      HOME_APP_KEY: `nxa_${'k'.repeat(43)}`,
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
