// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/external-accounts/runtime.ts
// Responsibility:   Implements runtime.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  CredentialVault,
  createProvider,
  discoverSetup,
  exchangeCode,
  googleProvider,
  type HostLookup,
  type MailProvider,
  microsoftProvider,
  type OAuthProvider,
  type OAuthProviderId,
  type ProviderDependencies,
  type StoredAccount,
} from '@nexus-mail/mail-connectors';
import type { AppConfig } from '../config.js';

export const EXTERNAL_MAIL = Symbol('EXTERNAL_MAIL');

/** Everything the external accounts module takes from the outside world; tests replace the parts. */
export interface ExternalMailRuntime {
  vault: CredentialVault | null;
  oauth: Record<OAuthProviderId, OAuthProvider | null>;
  discover: typeof discoverSetup;
  exchangeCode: typeof exchangeCode;
  createProvider: (account: StoredAccount, dependencies: ProviderDependencies) => MailProvider;
  fetch: typeof fetch;
  lookup?: HostLookup;
}

type RuntimeConfig = Pick<
  AppConfig,
  | 'CONNECTOR_KEK'
  | 'GOOGLE_OAUTH_CLIENT_ID'
  | 'GOOGLE_OAUTH_CLIENT_SECRET'
  | 'MICROSOFT_OAUTH_CLIENT_ID'
  | 'MICROSOFT_OAUTH_CLIENT_SECRET'
  | 'MICROSOFT_OAUTH_TENANT'
>;

export function externalMailRuntime(config: RuntimeConfig): ExternalMailRuntime {
  return {
    vault: config.CONNECTOR_KEK ? new CredentialVault(config.CONNECTOR_KEK) : null,
    oauth: {
      google: config.GOOGLE_OAUTH_CLIENT_ID
        ? googleProvider(config.GOOGLE_OAUTH_CLIENT_ID, config.GOOGLE_OAUTH_CLIENT_SECRET)
        : null,
      microsoft: config.MICROSOFT_OAUTH_CLIENT_ID
        ? microsoftProvider(
            config.MICROSOFT_OAUTH_CLIENT_ID,
            config.MICROSOFT_OAUTH_CLIENT_SECRET,
            config.MICROSOFT_OAUTH_TENANT,
          )
        : null,
    },
    discover: discoverSetup,
    exchangeCode,
    createProvider,
    fetch: (input, init) => fetch(input, init),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
