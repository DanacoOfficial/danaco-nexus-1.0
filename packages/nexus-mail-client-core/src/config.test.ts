// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/config.test.ts
// Responsibility:   Implements config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { clientEndpoints, isDevelopmentUrl } from './config.js';

const identity = { clientId: 'nexus-mail-mobile', redirectUri: 'pl.danaco-core.nexus-mail://callback' };

describe('clientEndpoints', () => {
  it('points at production by default', () => {
    expect(clientEndpoints({}, identity)).toEqual({
      issuer: 'https://danaco-nexus.pl',
      sessionUrl: 'https://mail.danaco-nexus.pl/.well-known/jmap',
      mailTokenUrl: 'https://mail.danaco-nexus.pl/v1/me/mail-token',
      externalAccountsUrl: 'https://mail.danaco-nexus.pl/v1/me/external-accounts',
      openpgpKeysUrl: 'https://mail.danaco-nexus.pl/v1/me/openpgp-keys',
      proxyUrl: 'https://mail.danaco-nexus.pl/v1/me/proxy',
      assistantUrl: 'https://mail.danaco-nexus.pl/v1/assistant',
      clientId: 'nexus-mail-mobile',
      redirectUri: 'pl.danaco-core.nexus-mail://callback',
      scopes: ['openid', 'email', 'profile', 'offline_access', 'nexus.mail', 'nexus.assistant'],
    });
  });

  it('accepts the loopback of the development stack and the emulator host', () => {
    const endpoints = clientEndpoints(
      {
        mailUrl: 'http://10.0.2.2:12080/',
        issuer: 'http://127.0.0.1:19100/',
        mailTokenUrl: 'http://10.0.2.2:13002/v1/me/mail-token',
        assistantUrl: 'http://localhost:13003/v1/assistant/',
      },
      identity,
    );
    expect(endpoints.sessionUrl).toBe('http://10.0.2.2:12080/.well-known/jmap');
    expect(endpoints.issuer).toBe('http://127.0.0.1:19100');
    expect(endpoints.mailTokenUrl).toBe('http://10.0.2.2:13002/v1/me/mail-token');
    expect(endpoints.externalAccountsUrl).toBe('http://10.0.2.2:13002/v1/me/external-accounts');
    expect(endpoints.proxyUrl).toBe('http://10.0.2.2:13002/v1/me/proxy');
    expect(endpoints.assistantUrl).toBe('http://localhost:13003/v1/assistant');
  });

  it('rejects plain HTTP to other hosts and invalid URLs, naming the setting', () => {
    const names = {
      mailUrl: 'EXPO_PUBLIC_NEXUS_URL',
      issuer: 'EXPO_PUBLIC_NEXUS_ISSUER',
      mailTokenUrl: 'EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL',
      assistantUrl: 'EXPO_PUBLIC_NEXUS_ASSISTANT_URL',
    };
    expect(() => clientEndpoints({ issuer: 'http://example.com' }, identity, names)).toThrow(
      'EXPO_PUBLIC_NEXUS_ISSUER',
    );
    expect(() => clientEndpoints({ mailUrl: 'not a url' }, identity, names)).toThrow('EXPO_PUBLIC_NEXUS_URL');
    expect(() => clientEndpoints({ mailTokenUrl: 'http://example.com/t' }, identity, names)).toThrow(
      'EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL',
    );
    expect(() => clientEndpoints({ assistantUrl: 'ftp://example.com' }, identity)).toThrow('assistantUrl');
  });
});

describe('isDevelopmentUrl', () => {
  it('recognises plain HTTP to a loopback host only', () => {
    expect(isDevelopmentUrl('http://127.0.0.1:12080/.well-known/jmap')).toBe(true);
    expect(isDevelopmentUrl('http://10.0.2.2:12080/')).toBe(true);
    expect(isDevelopmentUrl('https://127.0.0.1/')).toBe(false);
    expect(isDevelopmentUrl('http://mail.example.com/')).toBe(false);
    expect(isDevelopmentUrl('not a url')).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
