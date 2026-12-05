// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/outbox.test.ts
// Responsibility:   Implements outbox.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Identity, JmapNetworkError } from '@nexus-mail/jmap-client';
import { MemoryStore } from '@nexus-mail/sync';
import { describe, expect, it, vi } from 'vitest';
import { emptyFields } from '../composer.js';
import { MessageOutbox, type QueuedMessage } from './outbox.js';

const identity = { id: 'id1', name: 'Jan', email: 'jan@x.pl', textSignature: '' } as Identity;
const folders = { drafts: 'd', sent: 's' };
const message = (kind: QueuedMessage['kind'], to = 'ola@x.pl', sendAt?: string): QueuedMessage => ({
  kind,
  identityId: 'id1',
  fields: { ...emptyFields('id1'), to, subject: 'Temat', text: 'Treść' },
  ...(sendAt ? { sendAt } : {}),
});

function server(failure?: Error) {
  return {
    identities: vi.fn().mockResolvedValue({ list: [identity] }),
    saveDraft: vi.fn(() => (failure ? Promise.reject(failure) : Promise.resolve('email1'))),
    submit: vi.fn().mockResolvedValue('sub1'),
    cancelSubmission: vi.fn(),
    updateEmails: vi.fn(),
    destroyEmails: vi.fn(),
    emails: vi.fn().mockResolvedValue({ list: [{ id: 'email1', mailboxIds: { d: true } }] }),
  };
}

describe('MessageOutbox', () => {
  it('keeps a message and replaces it when the same message is kept again', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('draft'));
    await outbox.keep('w1', message('send'));
    const list = await outbox.list();
    expect(list).toHaveLength(1);
    expect(list[0]?.kind).toBe('send');
    expect(await outbox.waiting()).toBe(1);
    await outbox.drop('w1');
    expect(await outbox.waiting()).toBe(0);
  });

  it('sends a queued message through the server, with the chosen moment, and empties the queue', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('send', 'ola@x.pl', '2026-10-12T08:00:00.000Z'));
    const api = server();
    const result = await outbox.flush(api, () => folders);
    expect(result.delivered).toEqual(['w1']);
    expect(api.submit).toHaveBeenCalledWith(
      expect.objectContaining({ emailId: 'email1', sentMailboxId: 's' }),
    );
    expect(await outbox.list()).toEqual([]);
  });

  it('sends a queued message at once when no moment was chosen: nobody is at the screen to undo it', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('send', 'ola@x.pl'));
    const api = server();
    await outbox.flush(api, () => folders);
    expect(api.submit.mock.calls.at(-1)?.[0]).not.toHaveProperty('sendAt');
  });

  it('saves a queued draft without sending it', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('draft', ''));
    const api = server();
    await outbox.flush(api, () => folders);
    expect(api.saveDraft).toHaveBeenCalledOnce();
    expect(api.submit).not.toHaveBeenCalled();
  });

  it('continues with the draft it already stored instead of making a second copy', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('send'));
    const api = server();
    api.submit.mockRejectedValueOnce(new JmapNetworkError(new Error('offline')));
    expect((await outbox.flush(api, () => folders)).offline).toBe(true);
    expect((await outbox.list())[0]?.payload.deliveryDraftId).toBe('email1');
    const result = await outbox.flush(api, () => folders);
    expect(result.delivered).toEqual(['w1']);
    // The second attempt replaced the stored draft (the same id was passed), it did not add another one.
    expect(api.saveDraft).toHaveBeenLastCalledWith(expect.anything(), 'd', 'email1');
  });

  it('does not send again a message whose draft has already left Drafts', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('send'));
    const api = server();
    api.submit.mockRejectedValueOnce(new JmapNetworkError(new Error('offline')));
    await outbox.flush(api, () => folders);
    api.emails.mockResolvedValue({ list: [{ id: 'email1', mailboxIds: { s: true } }] });
    const result = await outbox.flush(api, () => folders);
    expect(result.delivered).toEqual(['w1']);
    expect(api.submit).toHaveBeenCalledOnce();
  });

  it('stays in the queue while there is no connection', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('send'));
    const result = await outbox.flush(server(new JmapNetworkError(new Error('offline'))), () => folders);
    expect(result.offline).toBe(true);
    expect(await outbox.waiting()).toBe(1);
  });

  it('keeps a refused message with the reason until the person retries', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('send', 'to nie jest adres'));
    const result = await outbox.flush(server(), () => folders);
    expect(result.failed).toHaveLength(1);
    expect(await outbox.waiting()).toBe(0);
    expect((await outbox.refused())[0]?.failure).toBeTruthy();
    await outbox.retry('w1');
    expect(await outbox.waiting()).toBe(1);
  });

  it('does not deliver before the folders are known', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('w1', message('send'));
    const result = await outbox.flush(server(), () => null);
    expect(result.failed).toHaveLength(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
