// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-mail-connectors/src/factory.ts
// Responsibility:   Implements factory.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { z } from 'zod';
import { EwsProvider } from './ews-provider.js';
import { GmailProvider } from './gmail-provider.js';
import { GraphProvider } from './graph-provider.js';
import { ImapProvider } from './imap-provider.js';
import type { AccessTokenSource } from './http.js';
import type { HostLookup } from './net-guard.js';
import { OAuthTokenSource, type OAuthProvider, type OAuthProviderId } from './oauth.js';
import {
  ConnectorError,
  type CredentialUpdate,
  type ExternalAccountKind,
  type MailProvider,
  type StoredCredentials,
} from './types.js';

const Endpoint = z.object({
  host: z.string().min(1).max(253),
  port: z.number().int().min(1).max(65535),
  security: z.enum(['tls', 'starttls']),
});

export const accountSettingsSchemas = {
  imap: z.object({ imap: Endpoint, smtp: Endpoint, email: z.email() }),
  gmail: z.object({ email: z.email() }),
  microsoft: z.object({ email: z.email() }),
  ews: z.object({ url: z.url({ protocol: /^https$/ }), email: z.email() }),
} satisfies Record<ExternalAccountKind, z.ZodType>;

export interface StoredAccount {
  id: string;
  kind: ExternalAccountKind;
  settings: unknown;
  credentials: StoredCredentials;
}

export interface ProviderDependencies {
  oauth: Record<OAuthProviderId, OAuthProvider | null>;
  persist: CredentialUpdate;
  fetch?: typeof fetch;
  lookup?: HostLookup;
  now?: () => number;
  report?: (event: string) => void;
}

function tokenSource(
  provider: OAuthProviderId,
  credentials: StoredCredentials,
  dependencies: ProviderDependencies,
): AccessTokenSource {
  const configured = dependencies.oauth[provider];
  if (!configured) {
    throw new ConnectorError('not-configured', 'The sign-in application of this provider is not set up.');
  }
  if (credentials.kind !== 'oauth' || credentials.provider !== provider) {
    throw new ConnectorError('auth', 'The account has no sign-in saved.');
  }
  const source = new OAuthTokenSource(
    configured,
    credentials,
    dependencies.persist,
    dependencies.fetch,
    dependencies.now,
  );
  return (refresh) => source.accessToken(refresh);
}

function passwordOf(credentials: StoredCredentials) {
  if (credentials.kind !== 'password') throw new ConnectorError('auth', 'The account has no password saved.');
  return credentials;
}

/** The adapter for a stored account; settings are validated here, so a damaged record fails early. */
export function createProvider(account: StoredAccount, dependencies: ProviderDependencies): MailProvider {
  const { fetch: fetchImpl, lookup, report } = dependencies;
  switch (account.kind) {
    case 'imap':
      return new ImapProvider({
        settings: accountSettingsSchemas.imap.parse(account.settings),
        credentials: passwordOf(account.credentials),
        ...(lookup ? { lookup } : {}),
        ...(report ? { report } : {}),
      });
    case 'gmail':
      return new GmailProvider(tokenSource('google', account.credentials, dependencies), fetchImpl);
    case 'microsoft':
      return new GraphProvider(tokenSource('microsoft', account.credentials, dependencies), fetchImpl);
    case 'ews':
      return new EwsProvider({
        settings: accountSettingsSchemas.ews.parse(account.settings),
        credentials: passwordOf(account.credentials),
        ...(fetchImpl ? { fetch: fetchImpl } : {}),
        ...(lookup ? { lookup } : {}),
      });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
