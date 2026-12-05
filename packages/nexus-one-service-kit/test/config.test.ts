// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-service-kit/test/config.test.ts
// Responsibility:   Implements config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { base64Key, baseEnv, ConfigError, loadConfig } from '../src/config';

const schema = z.object({ ...baseEnv, DANACO_NEXUS_1_KEK: base64Key });
const valid = {
  PORT: '8080',
  DANACO_NEXUS_1_REGION: 'eu-central-1',
  DATABASE_URL: 'postgres://u:p@db:5432/nexus',
  VALKEY_URL: 'redis://cache:6379',
  PUBLIC_ORIGIN: 'https://account.nexus.test',
  CORS_ORIGINS: 'https://a.test, https://b.test,',
  DANACO_NEXUS_1_KEK: Buffer.alloc(32, 1).toString('base64'),
};

describe('loadConfig', () => {
  it('parses, coerces and applies defaults', () => {
    const config = loadConfig(schema, valid);
    expect(config.PORT).toBe(8080);
    expect(config.NODE_ENV).toBe('production');
    expect(config.LOG_LEVEL).toBe('info');
    expect(config.CORS_ORIGINS).toEqual(['https://a.test', 'https://b.test']);
  });

  it('reports every invalid variable at once', () => {
    try {
      loadConfig(schema, {
        ...valid,
        PORT: '0',
        DANACO_NEXUS_1_REGION: 'europe',
        DATABASE_URL: 'mysql://x',
        DANACO_NEXUS_1_KEK: 'c2hvcnQ=',
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      const issues = (error as ConfigError).issues.join('\n');
      expect(issues).toContain('PORT');
      expect(issues).toContain('DANACO_NEXUS_1_REGION: expected a region id');
      expect(issues).toContain('DATABASE_URL');
      expect(issues).toContain('DANACO_NEXUS_1_KEK: must be 32 bytes');
      expect((error as ConfigError).message).toMatch(/^Invalid configuration:\n {2}- /);
    }
  });

  it('labels root-level failures', () => {
    expect(() => loadConfig(z.string(), {} as never)).toThrow('(root)');
  });

  it('reads process.env by default', () => {
    expect(() => loadConfig(z.object({ DANACO_NEXUS_1_TEST_ONLY_VARIABLE: z.string() }))).toThrow(
      ConfigError,
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
