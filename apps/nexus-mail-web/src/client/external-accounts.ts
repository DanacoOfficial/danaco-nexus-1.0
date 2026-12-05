// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/external-accounts.ts
// Responsibility:   Implements external-accounts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { ExternalAccountsApi } from '@nexus-mail/client-core';

export {
  ExternalAccountsApi,
  ExternalApiError,
  type DiscoveredSetup,
  type ExternalAccount,
  type ExternalAction,
  type ExternalAddress,
  type ExternalCapabilities,
  type ExternalDetail,
  type ExternalFolder,
  type ExternalKind,
  type ExternalSummary,
  type PasswordAccountInput,
  type ServerEndpoint,
  type UnifiedExternalPage,
} from '@nexus-mail/client-core';

/** Accounts at other providers through the BFF (`/api/control/external-accounts`); no token reaches the page. */
export function bffExternalAccounts(fetchImpl?: typeof fetch): ExternalAccountsApi {
  return new ExternalAccountsApi(
    '/api/control/external-accounts',
    null,
    fetchImpl ?? ((input, init) => fetch(input, init)),
    { 'x-requested-with': 'nexus' },
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
