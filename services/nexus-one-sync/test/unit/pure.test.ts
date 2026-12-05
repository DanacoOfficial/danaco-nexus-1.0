// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/test/unit/pure.test.ts
// Responsibility:   Implements pure.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { Clock } from '../../src/common/clock';
import { uuidv7 } from '../../src/common/ids';
import { requestMeta } from '../../src/common/request-meta';
import { loadAccountConfig } from '../../src/config';
import { PLAN_LIMITS, planId, planLimits } from '@nexus/service-kit';

const baseEnv = {
  PORT: '8080',
  DANACO_NEXUS_1_REGION: 'eu-central-1',
  DATABASE_URL: 'postgres://u:p@db/nexus',
  VALKEY_URL: 'redis://cache:6379',
  PUBLIC_ORIGIN: 'https://account.nexus.test',
  DANACO_NEXUS_1_KEK: `k1:${Buffer.alloc(32).toString('base64')}`,
};

describe('configuration', () => {
  it('applies defaults and parses lists', () => {
    const config = loadAccountConfig({ ...baseEnv, DANACO_NEXUS_1_KEK_PREVIOUS: 'a:AAAA, b:BBBB' });
    expect(config.DANACO_NEXUS_1_KEK_PREVIOUS).toEqual(['a:AAAA', 'b:BBBB']);
    expect(config.BROWSER_CLIENT_ID).toBe('nexus-browser');
    expect(config.SYNC_PORT).toBe(8081);
  });

  it('reads the Sync deletion secret from a mounted file unless the variable is set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexus-config-'));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    const file = join(dir, 'sync-secret');
    writeFileSync(file, 'from-file-secret-0123456789abcdef\n');
    expect(
      loadAccountConfig({ ...baseEnv, DANACO_NEXUS_1_ONE_SYNC_SECRET_FILE: file }).DANACO_NEXUS_1_ONE_SYNC_SECRET,
    ).toBe('from-file-secret-0123456789abcdef');
    expect(
      loadAccountConfig({
        ...baseEnv,
        DANACO_NEXUS_1_ONE_SYNC_SECRET: 'from-env',
        DANACO_NEXUS_1_ONE_SYNC_SECRET_FILE: file,
      }).DANACO_NEXUS_1_ONE_SYNC_SECRET,
    ).toBe('from-env');
    expect(loadAccountConfig(baseEnv).DANACO_NEXUS_1_ONE_SYNC_SECRET).toBeUndefined();
    const empty = join(dir, 'empty');
    writeFileSync(empty, '\n');
    expect(() => loadAccountConfig({ ...baseEnv, DANACO_NEXUS_1_ONE_SYNC_SECRET_FILE: empty })).toThrow(
      'DANACO_NEXUS_1_ONE_SYNC_SECRET_FILE points to an empty file',
    );
    expect(() =>
      loadAccountConfig({ ...baseEnv, DANACO_NEXUS_1_ONE_SYNC_SECRET_FILE: join(dir, 'missing') }),
    ).toThrow('ENOENT');
  });

  it('reads the secret of the Home account events from its own mounted file unless the variable is set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'nexus-config-'));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    const file = join(dir, 'zdarzenia-sync');
    writeFileSync(file, 'events-secret-0123456789abcdef\n');
    const fromFile = loadAccountConfig({ ...baseEnv, ZDARZENIA_KONTA_SEKRET_FILE: file });
    expect(fromFile.ZDARZENIA_KONTA_SEKRET).toBe('events-secret-0123456789abcdef');
    // A separate secret: the file of the events does not set the one of the other internal calls.
    expect(fromFile.DANACO_NEXUS_1_ONE_SYNC_SECRET).toBeUndefined();
    expect(
      loadAccountConfig({
        ...baseEnv,
        ZDARZENIA_KONTA_SEKRET: 'from-env',
        ZDARZENIA_KONTA_SEKRET_FILE: file,
      }).ZDARZENIA_KONTA_SEKRET,
    ).toBe('from-env');
    expect(loadAccountConfig(baseEnv).ZDARZENIA_KONTA_SEKRET).toBeUndefined();
    const empty = join(dir, 'empty');
    writeFileSync(empty, '\n');
    expect(() => loadAccountConfig({ ...baseEnv, ZDARZENIA_KONTA_SEKRET_FILE: empty })).toThrow(
      'ZDARZENIA_KONTA_SEKRET_FILE points to an empty file',
    );
  });
});

describe('small utilities', () => {
  it('generates time-ordered UUIDv7', () => {
    const a = uuidv7(1_700_000_000_000);
    const b = uuidv7(1_700_000_000_001);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a < b).toBe(true);
    expect(uuidv7()).toHaveLength(36);
  });

  it('reads request metadata with and without a user agent', () => {
    expect(requestMeta({ ip: '1.1.1.1', headers: { 'user-agent': 'UA' } } as never)).toEqual({
      ip: '1.1.1.1',
      userAgent: 'UA',
    });
    expect(requestMeta({ ip: '1.1.1.1', headers: {} } as never)).toEqual({
      ip: '1.1.1.1',
      userAgent: '',
    });
  });

  it('provides wall-clock time', () => {
    expect(Math.abs(new Clock().now().getTime() - Date.now())).toBeLessThan(1000);
  });

  it('falls back to the free plan for unknown plans and maps the plans of Nexus Home', () => {
    expect(planId('enterprise')).toBe('free');
    expect(planId(null)).toBe('free');
    expect(planId('professional')).toBe('professional');
    expect(planLimits('enterprise')).toEqual(PLAN_LIMITS.free);
    expect(planLimits('premium')).toEqual({ synchronizacja: false, wersjonowanie: false });
    expect(planLimits('ultra')).toEqual({ synchronizacja: true, wersjonowanie: true });
  });

  it('takes the limits Home reports over the catalog table', () => {
    expect(planLimits('free', { synchronizacja: 1, wersjonowanie: 0 })).toEqual({
      synchronizacja: true,
      wersjonowanie: false,
    });
    expect(planLimits('professional', { zadania_rownolegle: 8 })).toEqual(PLAN_LIMITS.professional);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
