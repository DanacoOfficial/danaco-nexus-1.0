// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/factory.test.ts
// Responsibility:   Implements factory.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { accountSettingsSchemas, createProvider, type ProviderDependencies } from './factory.js';
import { EwsProvider } from './ews-provider.js';
import { GmailProvider } from './gmail-provider.js';
import { GraphProvider } from './graph-provider.js';
import { ImapProvider } from './imap-provider.js';
import { googleProvider, microsoftProvider } from './oauth.js';
import type { OAuthCredentials, PasswordCredentials } from './types.js';

const dependencies = (overrides: Partial<ProviderDependencies> = {}): ProviderDependencies => ({
  oauth: { google: googleProvider('g', undefined), microsoft: microsoftProvider('m', undefined, 'common') },
  persist: async () => undefined,
  ...overrides,
});

const password: PasswordCredentials = { kind: 'password', username: 'ala', password: 'tajne' };
const oauth = (provider: 'google' | 'microsoft'): OAuthCredentials => ({
  kind: 'oauth',
  provider,
  refreshToken: 'rt',
  scope: 's',
});
const endpoint = { host: 'imap.example.pl', port: 993, security: 'tls' };

describe('createProvider', () => {
  it('builds the adapter that matches the account kind', () => {
    const imapSettings = {
      imap: endpoint,
      smtp: { ...endpoint, host: 'smtp.example.pl' },
      email: 'ala@example.pl',
    };
    expect(
      createProvider(
        { id: '1', kind: 'imap', settings: imapSettings, credentials: password },
        dependencies(),
      ),
    ).toBeInstanceOf(ImapProvider);
    expect(
      createProvider(
        { id: '2', kind: 'gmail', settings: { email: 'a@gmail.com' }, credentials: oauth('google') },
        dependencies(),
      ),
    ).toBeInstanceOf(GmailProvider);
    expect(
      createProvider(
        { id: '3', kind: 'microsoft', settings: { email: 'a@outlook.com' }, credentials: oauth('microsoft') },
        dependencies(),
      ),
    ).toBeInstanceOf(GraphProvider);
    expect(
      createProvider(
        {
          id: '4',
          kind: 'ews',
          settings: { url: 'https://mail.contoso.pl/EWS/Exchange.asmx', email: 'a@contoso.pl' },
          credentials: password,
        },
        dependencies({ fetch: fetch, lookup: async () => ['93.184.216.34'], report: () => undefined }),
      ),
    ).toBeInstanceOf(EwsProvider);
  });

  it('reports a provider whose sign-in application is not set up', () => {
    expect(() =>
      createProvider(
        { id: '2', kind: 'gmail', settings: { email: 'a@gmail.com' }, credentials: oauth('google') },
        dependencies({ oauth: { google: null, microsoft: null } }),
      ),
    ).toThrow(expect.objectContaining({ code: 'not-configured' }));
  });

  it('refuses credentials of the wrong type', () => {
    expect(() =>
      createProvider(
        { id: '2', kind: 'gmail', settings: { email: 'a@gmail.com' }, credentials: password },
        dependencies(),
      ),
    ).toThrow(expect.objectContaining({ code: 'auth' }));
    expect(() =>
      createProvider(
        { id: '2', kind: 'gmail', settings: { email: 'a@gmail.com' }, credentials: oauth('microsoft') },
        dependencies(),
      ),
    ).toThrow(expect.objectContaining({ code: 'auth' }));
    expect(() =>
      createProvider(
        {
          id: '1',
          kind: 'ews',
          settings: { url: 'https://x.pl/EWS', email: 'a@x.pl' },
          credentials: oauth('google'),
        },
        dependencies(),
      ),
    ).toThrow(expect.objectContaining({ code: 'auth' }));
  });

  it('rejects damaged settings and cleartext servers', () => {
    expect(() =>
      createProvider({ id: '1', kind: 'imap', settings: {}, credentials: password }, dependencies()),
    ).toThrow();
    expect(
      accountSettingsSchemas.imap.safeParse({
        imap: { ...endpoint, security: 'none' },
        smtp: endpoint,
        email: 'a@b.pl',
      }).success,
    ).toBe(false);
    expect(accountSettingsSchemas.ews.safeParse({ url: 'http://mail.pl/EWS', email: 'a@b.pl' }).success).toBe(
      false,
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
