// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/server/config.test.ts
// Responsibility:   Implements config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { WebConfigSchema } from './config';

const env = {
  PUBLIC_URL: 'https://poczta.example.com',
  HOME_ISSUER: 'https://home.example.com',
  CONTROL_PLANE_URL: 'https://cp.example.com',
  ACCOUNT_CENTER_URL: 'https://konto.example.com',
  JMAP_URL: 'http://127.0.0.1:12080',
  VALKEY_URL: 'redis://127.0.0.1:6379',
  SESSION_KEY: randomBytes(32).toString('base64'),
};

describe('the host for other programs', () => {
  it('is optional and, when given, a host name', () => {
    expect(WebConfigSchema.parse(env).MAIL_PUBLIC_HOST).toBeUndefined();
    expect(WebConfigSchema.parse({ ...env, MAIL_PUBLIC_HOST: 'mail.example.com' }).MAIL_PUBLIC_HOST).toBe(
      'mail.example.com',
    );
    expect(() => WebConfigSchema.parse({ ...env, MAIL_PUBLIC_HOST: 'x' })).toThrow();
  });
});

describe('the request limits', () => {
  it('are on unless switched off', () => {
    expect(WebConfigSchema.parse(env).REQUEST_LIMITS).toBe('on');
    expect(() => WebConfigSchema.parse({ ...env, REQUEST_LIMITS: 'no' })).toThrow();
  });

  it('can be switched off only on a loopback public address', () => {
    expect(() => WebConfigSchema.parse({ ...env, REQUEST_LIMITS: 'off' })).toThrow(/loopback/);
    for (const url of ['http://poczta.localhost:13080', 'http://localhost:3000', 'http://127.0.0.1:3000', 'http://[::1]:3000']) {
      expect(WebConfigSchema.parse({ ...env, PUBLIC_URL: url, REQUEST_LIMITS: 'off' }).REQUEST_LIMITS).toBe('off');
    }
    expect(() =>
      WebConfigSchema.parse({ ...env, PUBLIC_URL: 'http://localhost.example.com', REQUEST_LIMITS: 'off' }),
    ).toThrow();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
