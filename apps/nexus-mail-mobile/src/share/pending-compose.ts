// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/share/pending-compose.ts
// Responsibility:   Implements pending-compose.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ComposeFields } from '@nexus-mail/client-core';
import type { SharedFile } from './share-intake';

/** Fields and files waiting for the compose screen to take them (what another app shared, or the assistant proposed). */
let pending: { fields: Partial<ComposeFields>; files: SharedFile[] } | null = null;

export function hand(fields: Partial<ComposeFields>, files: SharedFile[] = []): void {
  pending = { fields, files };
}

export function take(): { fields: Partial<ComposeFields>; files: SharedFile[] } | null {
  const value = pending;
  pending = null;
  return value;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
