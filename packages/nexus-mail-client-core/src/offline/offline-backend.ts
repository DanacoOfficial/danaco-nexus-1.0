// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/offline-backend.ts
// Responsibility:   Implements offline-backend.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { JmapNetworkError } from '@nexus-mail/jmap-client';
import type { MailBackend } from '@nexus-mail/sync';

/**
 * Stands in for the mail server when the app starts without a connection: every request fails the way a
 * missing network does, so the repository answers from the local replica and keeps changes in the queue.
 */
export function offlineBackend(accountId: string): MailBackend & {
  conversation: () => Promise<never>;
} {
  const down = () => Promise.reject(new JmapNetworkError(new Error('no connection')));
  return {
    accountId,
    mailboxes: down,
    mailboxChanges: down,
    emails: down,
    emailChanges: down,
    page: down,
    updateEmails: down,
    destroyEmails: down,
    conversation: down,
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
