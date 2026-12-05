// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/stalwart-key.test.ts
// Responsibility:   Implements stalwart-key.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { StalwartAdminClient } from '@nexus-mail/stalwart-client';
import { describe, expect, it, vi } from 'vitest';
import { ConfigError, loadConfig } from './config.js';
import { DomainProblem } from './problem.js';
import { stalwartClient } from './stalwart-key.js';
import { testConfig } from './test-support/harness.js';

describe('mail-server API key', () => {
  it('uses a key given directly', () => {
    expect(stalwartClient({ STALWART_URL: 'http://s', STALWART_API_KEY: 'api_x' })).toBeInstanceOf(
      StalwartAdminClient,
    );
  });

  it('reads a key file at the first call, refuses until it exists and keeps it afterwards', async () => {
    const files = new Map<string, string>();
    const read = vi.fn((path: string) => {
      const value = files.get(path);
      if (value === undefined) throw new Error('ENOENT');
      return value;
    });
    const client = stalwartClient(
      { STALWART_URL: 'http://s', STALWART_API_KEY_PATH: '/credentials/key' },
      read,
    );
    expect(read).not.toHaveBeenCalled();
    expect(() => Reflect.get(client, 'listDomains')).toThrow(DomainProblem);
    files.set('/credentials/key', '  \n');
    expect(() => Reflect.get(client, 'listDomains')).toThrow('not ready');
    files.set('/credentials/key', 'api_secret\n');
    expect(typeof Reflect.get(client, 'listDomains')).toBe('function');
    files.delete('/credentials/key');
    expect(typeof Reflect.get(client, 'reloadSettings')).toBe('function');
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('answers lookups of names that are not client methods without the key file', () => {
    const read = vi.fn(() => {
      throw new Error('ENOENT');
    });
    const client = stalwartClient({ STALWART_URL: 'http://s', STALWART_API_KEY_PATH: '/k' }, read);
    expect(Reflect.get(client, 'onModuleInit')).toBeUndefined();
    expect(Reflect.get(client, 'then')).toBeUndefined();
    expect(Reflect.get(client, Symbol.toStringTag)).toBeUndefined();
    expect(read).not.toHaveBeenCalled();
    expect(() => Reflect.get(client, 'listDomains')).toThrow(DomainProblem);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('requires exactly one of the key and its file', () => {
    expect(testConfig().STALWART_API_KEY).toBe('api_test');
    const fromFile = loadConfig({ ...base(), STALWART_API_KEY: undefined, STALWART_API_KEY_PATH: '/k' });
    expect(fromFile.STALWART_API_KEY_PATH).toBe('/k');
    const both = () => loadConfig({ ...base(), STALWART_API_KEY_PATH: '/k' });
    expect(both).toThrow(ConfigError);
    const none = () => loadConfig({ ...base(), STALWART_API_KEY: undefined });
    expect(none).toThrow('STALWART_API_KEY');
  });
});

function base(): Record<string, string | undefined> {
  const config = testConfig();
  return {
    DATABASE_URL: config.DATABASE_URL,
    STALWART_URL: config.STALWART_URL,
    STALWART_API_KEY: 'api_test',
    SERVICE_TOKENS: config.SERVICE_TOKENS.join(','),
    WEBHOOK_SECRET: config.WEBHOOK_SECRET,
    HOME_ISSUER: config.HOME_ISSUER,
    HOME_APP_KEY: config.HOME_APP_KEY,
    MAIL_TOKEN_ISSUER: config.MAIL_TOKEN_ISSUER,
    MAIL_TOKEN_SIGNING_KEY: config.MAIL_TOKEN_SIGNING_KEY,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
