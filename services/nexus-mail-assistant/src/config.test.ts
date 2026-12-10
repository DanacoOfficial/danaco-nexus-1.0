// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/config.test.ts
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

const base = {
  HOME_ISSUER: 'https://home.example.com',
  DANACO_NEXUS_1_API_URL: 'https://danaco-nexus.pl',
};

describe('withFileSecrets', () => {
  it('reads NAME from NAME_FILE unless NAME is set', () => {
    const read = (path: string) => (path === '/run/secrets/key' ? 'value\n' : 'other');
    expect(
      withFileSecrets(
        {
          DANACO_NEXUS_1_API_URL_FILE: '/run/secrets/key',
          HOME_ISSUER: 'set',
          HOME_ISSUER_FILE: '/x',
          EMPTY_FILE: '',
        },
        read,
      ),
    ).toMatchObject({ DANACO_NEXUS_1_API_URL: 'value', HOME_ISSUER: 'set' });
  });

  it('reads real files by default', () => {
    const directory = mkdtempSync(join(tmpdir(), 'secrets-'));
    onTestFinished(() => {
      rmSync(directory, { recursive: true, force: true });
    });
    writeFileSync(join(directory, 'issuer'), 'https://home.example.com');
    expect(
      loadConfig({ ...base, HOME_ISSUER_FILE: join(directory, 'issuer'), HOME_ISSUER: undefined })
        .HOME_ISSUER,
    ).toBe('https://home.example.com');
  });
});

describe('loadConfig', () => {
  it('defaults to the Nexus assistant as the only source of answers', () => {
    expect(loadConfig(base)).toMatchObject({
      HOST: '127.0.0.1',
      PORT: 13003,
      DANACO_NEXUS_1_API_URL: 'https://danaco-nexus.pl',
      HOME_AUDIENCE: 'nexus-mail',
      HOME_CLIENTS: ['nexus-mail-web', 'nexus-mail-mobile', 'nexus-mail-desktop'],
      MAX_INPUT_CHARS: 55_000,
      DANACO_NEXUS_1_ASSISTANT_TIMEOUT_MS: 120_000,
    });
  });

  it('rejects a missing Nexus address and missing settings', () => {
    expect(() => loadConfig({ HOME_ISSUER: base.HOME_ISSUER })).toThrow('DANACO_NEXUS_1_API_URL');
    expect(() => loadConfig({ DANACO_NEXUS_1_API_URL: base.DANACO_NEXUS_1_API_URL })).toThrow();
    expect(() => loadConfig({})).toThrow();
    expect(() => loadConfig({ ...base, MAX_INPUT_CHARS: '60000' })).toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
