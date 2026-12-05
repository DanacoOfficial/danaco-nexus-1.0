// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ClientEndpoints, clientEndpoints } from '@nexus-mail/client-core';

/** Nexus Home client of the desktop app and the return address registered for it (RFC 8252 private-use scheme). */
export const DESKTOP_IDENTITY = {
  clientId: 'nexus-mail-desktop',
  redirectUri: 'pl.danaco-core.nexus-mail://callback',
} as const;

/** Build-time overrides (`VITE_*`) for development stacks; production builds use the defaults. */
export function desktopEndpoints(environment: Record<string, string | undefined>): ClientEndpoints {
  return clientEndpoints(
    {
      mailUrl: environment['VITE_NEXUS_URL'],
      issuer: environment['VITE_NEXUS_ISSUER'],
      mailTokenUrl: environment['VITE_NEXUS_MAIL_TOKEN_URL'],
      assistantUrl: environment['VITE_NEXUS_ASSISTANT_URL'],
    },
    DESKTOP_IDENTITY,
    {
      mailUrl: 'VITE_NEXUS_URL',
      issuer: 'VITE_NEXUS_ISSUER',
      mailTokenUrl: 'VITE_NEXUS_MAIL_TOKEN_URL',
      assistantUrl: 'VITE_NEXUS_ASSISTANT_URL',
    },
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
