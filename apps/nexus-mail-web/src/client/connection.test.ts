// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/connection.test.ts
// Responsibility:   Implements connection.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { MailApi } from '@nexus-mail/jmap-client';
import type { OutboxEntry } from '@nexus-mail/sync';
import { describe, expect, it, vi } from 'vitest';
import { outboxDelivery } from './connection';
import type { QueuedMessage } from './queued-message';

const identity = {
  id: 'i1',
  name: 'Jan',
  email: 'jan@example.com',
  replyTo: null,
  bcc: null,
  textSignature: '',
  htmlSignature: '',
  mayDelete: false,
};

function entry(message: Partial<QueuedMessage> & Pick<QueuedMessage, 'kind'>): OutboxEntry<QueuedMessage> {
  return {
    id: 'w1',
    kind: message.kind,
    createdAt: 1,
    attempts: 0,
    failure: null,
    payload: {
      identityId: 'i1',
      fields: { identityId: 'i1', to: 'anna@example.com', cc: '', bcc: '', subject: 'Plan', text: 'Treść' },
      ...message,
    },
  };
}

function api() {
  return {
    identities: vi.fn(() => Promise.resolve({ list: [identity] })),
    saveDraft: vi.fn(() => Promise.resolve('d1')),
    submit: vi.fn(() => Promise.resolve('s1')),
  };
}

const folders = () => ({ drafts: 'drafts', sent: 'sent' });

describe('delivering what waited in the outbox', () => {
  it('sends a message at once, without the undo window', async () => {
    const fake = api();
    await outboxDelivery(fake as unknown as MailApi, folders)(entry({ kind: 'send' }));
    expect(fake.saveDraft).toHaveBeenCalledTimes(1);
    const submitted = fake.submit.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(submitted[0]).toMatchObject({ emailId: 'd1', identityId: 'i1' });
    expect(submitted[0]).not.toHaveProperty('sendAt');
  });

  it('keeps the chosen time of a scheduled message', async () => {
    const fake = api();
    await outboxDelivery(
      fake as unknown as MailApi,
      folders,
    )(entry({ kind: 'send', sendAt: '2026-10-12T07:00:00.000Z' }));
    const submitted = fake.submit.mock.calls[0] as unknown as [{ sendAt: { at: Date } }];
    expect(submitted[0].sendAt.at.toISOString()).toBe('2026-10-12T07:00:00.000Z');
  });

  it('only saves a draft', async () => {
    const fake = api();
    await outboxDelivery(fake as unknown as MailApi, folders)(entry({ kind: 'draft' }));
    expect(fake.saveDraft).toHaveBeenCalledTimes(1);
    expect(fake.submit).not.toHaveBeenCalled();
  });

  it('refuses a message it cannot make sense of, and waits for the folders to load', async () => {
    const fake = api();
    const invalid = entry({
      kind: 'send',
      fields: { identityId: 'zzz', to: 'anna@example.com', cc: '', bcc: '', subject: '', text: '' },
    });
    await expect(outboxDelivery(fake as unknown as MailApi, folders)(invalid)).rejects.toThrow('no-identity');
    await expect(
      outboxDelivery(fake as unknown as MailApi, () => null)(entry({ kind: 'send' })),
    ).rejects.toThrow('folders');
    expect(fake.submit).not.toHaveBeenCalled();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
