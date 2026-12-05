// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/queued-message.ts
// Responsibility:   Implements queued-message.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ComposeFields } from './composer';

/** A message written without a connection: what the outbox keeps until the server can take it. */
export interface QueuedMessage {
  kind: 'send' | 'draft';
  fields: ComposeFields;
  identityId: string;
  /** Server draft this window already saved: delivery replaces it instead of adding a second copy. */
  draftId?: string;
  /**
   * The draft the delivery itself stored on the server, noted by the outbox as soon as it exists: a retry continues
   * with it instead of making a second copy, and does not send a message that already left.
   */
  deliveryDraftId?: string;
  /** Moment to release a scheduled message (ISO 8601). */
  sendAt?: string;
  /** An encrypted or signed message: its bytes (base64) and envelope. The plain text is not kept next to it. */
  sealed?: { message: string; from: string; recipients: string[] };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
