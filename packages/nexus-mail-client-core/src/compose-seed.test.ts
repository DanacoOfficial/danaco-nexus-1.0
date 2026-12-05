// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/compose-seed.test.ts
// Responsibility:   Implements compose-seed.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email, Identity } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { seedToFields } from './compose-seed.js';
import { createClientTranslator } from './messages.js';

const identity = { id: 'id1', name: 'Jan', email: 'jan@x.pl', textSignature: '' } as Identity;
const part = (extra: Record<string, unknown>) => ({
  partId: null,
  blobId: null,
  size: 5,
  name: null,
  type: 'text/plain',
  charset: null,
  disposition: null,
  cid: null,
  ...extra,
});
const email = {
  id: 'e1',
  blobId: 'b-e1',
  threadId: 't',
  subject: 'Plan',
  from: [{ name: 'Anna', email: 'anna@x.pl' }],
  to: [{ name: 'Jan', email: 'jan@x.pl' }],
  cc: [{ name: null, email: 'ola@x.pl' }],
  bcc: null,
  replyTo: null,
  receivedAt: '2026-10-01T08:00:00Z',
  sentAt: null,
  preview: '',
  keywords: {},
  mailboxIds: {},
  senderWarnings: [],
  importance: null,
  receiptRequested: false,
  messageId: ['<m@x>'],
  inReplyTo: ['<p@x>'],
  references: ['<p@x>'],
  bodyValues: { t: { value: 'Treść' } },
  textBody: [part({ partId: 't' })],
  htmlBody: [],
  attachments: [part({ blobId: 'b', name: 'a.pdf', type: 'application/pdf' })],
} as unknown as Email;

const context = {
  identity,
  translator: createClientTranslator('pl', 'UTC'),
  loadEmail: (id: string) =>
    Promise.resolve({ accountId: 'a', state: 's', list: id === 'e1' ? [email] : [], notFound: [] }),
};

describe('seedToFields', () => {
  it('opens an empty message', async () => {
    expect((await seedToFields({ kind: 'new' }, context)).fields).toMatchObject({
      identityId: 'id1',
      to: '',
    });
  });

  it('fills from a mailto link, and from a link that is not one', async () => {
    expect(
      (await seedToFields({ kind: 'mailto', url: 'mailto:a@x.pl?subject=Hej' }, context)).fields,
    ).toMatchObject({ to: 'a@x.pl', subject: 'Hej' });
    expect((await seedToFields({ kind: 'mailto', url: 'https://x.pl' }, context)).fields.to).toBe('');
  });

  it('merges ready fields', async () => {
    expect(
      (await seedToFields({ kind: 'fields', fields: { to: 'x@y.pl', text: 'Cześć' } }, context)).fields,
    ).toMatchObject({ to: 'x@y.pl', text: 'Cześć' });
  });

  it('replies and forwards the message it loads', async () => {
    expect((await seedToFields({ kind: 'reply', emailId: 'e1', all: false }, context)).fields).toMatchObject({
      to: 'Anna <anna@x.pl>',
      subject: 'Re: Plan',
    });
    expect((await seedToFields({ kind: 'forward', emailId: 'e1' }, context)).fields.subject).toBe(
      'Fwd: Plan',
    );
  });

  it('continues a saved draft with its recipients and attachments', async () => {
    const { fields, draftId } = await seedToFields({ kind: 'draft', emailId: 'e1' }, context);
    expect(draftId).toBe('e1');
    expect(fields).toMatchObject({
      to: 'Jan <jan@x.pl>',
      cc: 'ola@x.pl',
      bcc: '',
      subject: 'Plan',
      inReplyTo: ['<p@x>'],
    });
    expect(fields.attachments).toEqual([{ blobId: 'b', type: 'application/pdf', name: 'a.pdf', size: 5 }]);
  });

  it('fails when the message is gone', async () => {
    await expect(seedToFields({ kind: 'reply', emailId: 'none', all: true }, context)).rejects.toThrow(
      'gone',
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
