// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/assistant-errors.ts
// Responsibility:   Implements assistant-errors.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { StringKey } from './i18n.js';
import { NexusError } from './nexus-chat.js';
import { ServiceError } from './services.js';

const ERRORS: Record<string, StringKey> = {
  network_error: 'offline',
  signed_out: 'signedOut',
  wymagana_usluga_nexus: 'assistantNeedsPlan',
  brak_kredytow: 'assistantNoCredits',
  assistant_busy: 'assistantBusy',
  run_failed: 'assistantProviderError',
};

/** Message for a failed assistant request (shared by the side panel and the new tab page). */
export function errorKey(error: unknown): StringKey {
  if (error instanceof ServiceError) return ERRORS[error.code] ?? 'errorTitle';
  if (error instanceof Error && error.name === 'BridgeError') {
    const code = (error as { code?: string }).code;
    if (code === 'signed_out') return 'signedOut';
    if (code === 'file_too_large') return 'pdfTooLarge';
  }
  return 'errorTitle';
}

/** Plans page to offer with the error, when Nexus named one (402). */
export function purchaseUrl(error: unknown): string | undefined {
  return error instanceof NexusError ? error.purchaseUrl : undefined;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
