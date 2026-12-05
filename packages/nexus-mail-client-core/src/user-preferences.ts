// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/user-preferences.ts
// Responsibility:   Implements user-preferences.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReceiptPolicy, UserSettings } from '@nexus-mail/jmap-client';
import type { ComposeSeed } from './compose-seed.js';
import type { MessageView } from './message-view.js';

/** Choices for the time a sent message can be taken back, in seconds; 0 sends at once. */
export const UNDO_CHOICES = [0, 5, 10, 20, 30, 60] as const;

/** The zone the person chose for the calendar, or the zone of the device when they chose none. */
export function calendarZone(settings: Pick<UserSettings, 'timeZone'>, deviceZone: string): string {
  return settings.timeZone === '' ? deviceZone : settings.timeZone;
}

/**
 * What to do with a message that asks for a read receipt, by the policy of the person: `ask` shows the question,
 * `send` answers without asking, `none` leaves the request alone (the policy is "never", or nothing was asked).
 */
export function receiptAction(policy: ReceiptPolicy, view: Pick<MessageView, 'receiptRequested'>): 'ask' | 'send' | 'none' {
  if (!view.receiptRequested) return 'none';
  return policy === 'always' ? 'send' : policy === 'never' ? 'none' : 'ask';
}

/**
 * The message to write for a phishing report: the reported message goes as an attached `.eml` to the address of the
 * person's choice. Null when no address is set (the message then only goes to spam).
 */
export function phishingReport(
  view: Pick<MessageView, 'blobId' | 'size'>,
  address: string,
  subject: string,
): ComposeSeed | null {
  if (address.trim() === '' || view.blobId === '') return null;
  return {
    kind: 'fields',
    fields: {
      to: address.trim(),
      subject,
      attachments: [{ blobId: view.blobId, type: 'message/rfc822', name: 'report.eml', size: view.size }],
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
