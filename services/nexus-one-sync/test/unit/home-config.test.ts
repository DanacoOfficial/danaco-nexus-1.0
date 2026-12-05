// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/unit/home-config.test.ts
// Responsibility:   Implements home-config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { loadAccountConfig, requireHomeAppKey } from '../../src/config';
import { HomeClient } from '../../src/home/home.client';

const baseEnv = {
  PORT: '8080',
  DANACO_NEXUS_1_REGION: 'eu-central-1',
  DATABASE_URL: 'postgres://u:p@db/nexus',
  VALKEY_URL: 'redis://cache:6379',
  PUBLIC_ORIGIN: 'https://account.nexus.test',
  DANACO_NEXUS_1_KEK: `k1:${Buffer.alloc(32).toString('base64')}`,
};
const HOME = 'https://danaco-nexus.pl';

describe('Nexus Home configuration', () => {
  it('is off by default and reads addresses and client ids from the environment', () => {
    const off = loadAccountConfig(baseEnv);
    expect(off.DANACO_NEXUS_1_HOME_ISSUER).toBeUndefined();
    expect(off.DANACO_NEXUS_1_HOME_CLIENT_IDS).toEqual(['nexus-one-desktop', 'nexus-one-android']);
    expect(new HomeClient(off).configured).toBe(false);

    const on = loadAccountConfig({
      ...baseEnv,
      DANACO_NEXUS_1_HOME_ISSUER: `${HOME}/`,
      DANACO_NEXUS_1_HOME_API_URL: 'http://127.0.0.1:8950',
      DANACO_NEXUS_1_HOME_CLIENT_IDS: 'a, b,',
    });
    expect(on.DANACO_NEXUS_1_HOME_CLIENT_IDS).toEqual(['a', 'b']);
    const client = new HomeClient(on);
    expect(client.configured).toBe(true);
    expect(client.issuer).toBe(HOME);
  });

  it('reads the application key from a mounted file, and refuses an empty one', () => {
    const dir = mkdtempSync(join(tmpdir(), 'home-config-'));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    const file = join(dir, 'klucz');
    writeFileSync(file, `nxa_${'k'.repeat(43)}\n`);
    expect(
      loadAccountConfig({ ...baseEnv, DANACO_NEXUS_1_HOME_ISSUER: HOME, DANACO_NEXUS_1_HOME_APP_KEY_FILE: file })
        .DANACO_NEXUS_1_HOME_APP_KEY,
    ).toBe(`nxa_${'k'.repeat(43)}`);
    expect(
      loadAccountConfig({
        ...baseEnv,
        DANACO_NEXUS_1_HOME_ISSUER: HOME,
        DANACO_NEXUS_1_HOME_APP_KEY: 'explicit',
        DANACO_NEXUS_1_HOME_APP_KEY_FILE: file,
      }).DANACO_NEXUS_1_HOME_APP_KEY,
    ).toBe('explicit');
    const empty = join(dir, 'pusty');
    writeFileSync(empty, '\n');
    expect(() =>
      loadAccountConfig({ ...baseEnv, DANACO_NEXUS_1_HOME_ISSUER: HOME, DANACO_NEXUS_1_HOME_APP_KEY_FILE: empty }),
    ).toThrow('DANACO_NEXUS_1_HOME_APP_KEY_FILE points to an empty file');
  });

  it('lets the Account API start without Home or with Home and a key, never with Home alone', () => {
    expect(() => requireHomeAppKey(loadAccountConfig(baseEnv))).not.toThrow();
    expect(() =>
      requireHomeAppKey(
        loadAccountConfig({ ...baseEnv, DANACO_NEXUS_1_HOME_ISSUER: HOME, DANACO_NEXUS_1_HOME_APP_KEY: 'k' }),
      ),
    ).not.toThrow();
    expect(() =>
      requireHomeAppKey(loadAccountConfig({ ...baseEnv, DANACO_NEXUS_1_HOME_ISSUER: HOME })),
    ).toThrow('requires DANACO_NEXUS_1_HOME_APP_KEY');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
