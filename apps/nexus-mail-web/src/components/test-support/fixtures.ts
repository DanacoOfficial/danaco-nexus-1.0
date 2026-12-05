// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/test-support/fixtures.ts
// Responsibility:   Implements fixtures.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, Identity, Mailbox } from '@nexus-mail/jmap-client';

export function mailbox(
  id: string,
  role: Mailbox['role'],
  name: string,
  extra: Partial<Mailbox> = {},
): Mailbox {
  return {
    id,
    name,
    role,
    parentId: null,
    sortOrder: 0,
    totalEmails: 0,
    unreadEmails: 0,
    totalThreads: 0,
    unreadThreads: 0,
    isSubscribed: true,
    myRights: {
      mayReadItems: true,
      mayAddItems: true,
      mayRemoveItems: true,
      maySetSeen: true,
      maySetKeywords: true,
      mayCreateChild: true,
      mayRename: true,
      mayDelete: true,
      maySubmit: true,
    },
    ...extra,
  };
}

export const email: Email = {
  id: 'e1',
  blobId: 'b1',
  threadId: 't1',
  mailboxIds: { inbox: true },
  keywords: {},
  size: 10,
  receivedAt: '2026-09-30T10:00:00Z',
  messageId: ['<m1@x>'],
  inReplyTo: null,
  references: null,
  sender: null,
  from: [{ name: 'Anna', email: 'anna@example.com' }],
  to: [{ name: null, email: 'jan@example.com' }],
  cc: [{ name: null, email: 'ola@example.com' }],
  bcc: null,
  replyTo: null,
  subject: 'Plan',
  sentAt: '2026-09-30T10:00:00Z',
  hasAttachment: true,
  preview: 'podgląd',
  bodyValues: { '1': { value: 'Cześć', isEncodingProblem: false, isTruncated: false } },
  textBody: [
    {
      partId: '1',
      blobId: null,
      size: 5,
      name: null,
      type: 'text/plain',
      charset: null,
      disposition: null,
      cid: null,
    },
  ],
  htmlBody: [],
  attachments: [
    {
      partId: '2',
      blobId: 'a1',
      size: 20480,
      name: 'plik.pdf',
      type: 'application/pdf',
      charset: null,
      disposition: 'attachment',
      cid: null,
    },
  ],
} as unknown as Email;

export const identity: Identity = {
  id: 'i1',
  name: 'Jan',
  email: 'jan@example.com',
  replyTo: null,
  bcc: null,
  textSignature: '',
  htmlSignature: '',
  mayDelete: false,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
