// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/offline/outbox-delivery.test.ts
// Responsibility:   Implements outbox-delivery.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Identity } from '@nexus-mail/jmap-client';
import { MemoryStore, type OutboxEntry } from '@nexus-mail/sync';
import { describe, expect, it, vi } from 'vitest';
import { toBase64 } from '../bytes.js';
import { emptyFields } from '../composer.js';
import { MessageOutbox, outboxDelivery, type QueuedMessage } from './outbox.js';

const identity = { id: 'id1', name: 'Jan', email: 'jan@x.pl', textSignature: '' } as Identity;
const folders = { drafts: 'd', sent: 's' };

function api() {
  return {
    identities: vi.fn(() => Promise.resolve({ list: [identity] })),
    saveDraft: vi.fn(() => Promise.resolve('draft-1')),
    submit: vi.fn(() => Promise.resolve({ id: 'sub-1' })),
    cancelSubmission: vi.fn(),
    updateEmails: vi.fn(() => Promise.resolve()),
    destroyEmails: vi.fn(() => Promise.resolve()),
    emails: vi.fn(() => Promise.resolve({ list: [] as { id: string; mailboxIds: Record<string, boolean> }[] })),
    importDraft: vi.fn(() => Promise.resolve({ id: 'raw-1' })),
  };
}

const entry = (kind: 'send' | 'draft', over: Partial<QueuedMessage> = {}): OutboxEntry<QueuedMessage> =>
  ({
    id: 'o1',
    kind,
    payload: { kind, identityId: 'id1', fields: { ...emptyFields('id1'), to: 'anna@x.pl', subject: 'T', text: 'Treść' }, ...over },
    failure: null,
  }) as unknown as OutboxEntry<QueuedMessage>;

describe('delivering what waited in the outbox', () => {
  it('fails while the folders are not known', async () => {
    await expect(outboxDelivery(api() as never, () => null)(entry('send'))).rejects.toThrow('mailbox folders not loaded');
  });

  it('stores a draft and sends a message', async () => {
    const server = api();
    const deliver = outboxDelivery(server as never, () => folders);
    await deliver(entry('draft'));
    expect(server.saveDraft).toHaveBeenCalled();
    expect(server.submit).not.toHaveBeenCalled();
    await deliver(entry('send'));
    expect(server.submit).toHaveBeenCalled();
  });

  it('sends a scheduled message at its time', async () => {
    const server = api();
    await outboxDelivery(server as never, () => folders)(entry('send', { sendAt: '2026-12-01T08:00:00.000Z' }));
    expect(JSON.stringify(server.submit.mock.calls[0])).toContain('2026-12-01T08:00:00');
  });

  it('delivers the protected bytes as a draft or as a message', async () => {
    const server = api();
    const sealed = { message: toBase64(new Uint8Array([1, 2, 3])), from: 'jan@x.pl', recipients: ['anna@x.pl'] };
    const deliver = outboxDelivery(server as never, () => folders);
    await deliver(entry('draft', { sealed }));
    expect(server.importDraft).toHaveBeenCalled();
    await deliver(entry('send', { sealed, sendAt: '2026-12-01T08:00:00.000Z' }));
    expect(server.submit).toHaveBeenCalled();
    await deliver(entry('send', { sealed }));
    expect(server.submit).toHaveBeenCalledTimes(2);
  });

  it('continues with the draft an earlier attempt stored when it is still in Drafts', async () => {
    const server = api();
    server.emails.mockResolvedValue({ list: [{ id: 'draft-9', mailboxIds: { d: true } }] });
    const remember = vi.fn(() => Promise.resolve());
    await outboxDelivery(server as never, () => folders)(entry('send', { deliveryDraftId: 'draft-9' }), remember);
    expect(server.submit).toHaveBeenCalled();
  });

  it('does not send again a message whose draft is gone, but stores a draft again', async () => {
    const server = api();
    server.emails.mockResolvedValue({ list: [] });
    const deliver = outboxDelivery(server as never, () => folders);
    await deliver(entry('send', { deliveryDraftId: 'draft-9' }));
    expect(server.submit).not.toHaveBeenCalled();
    await deliver(entry('draft', { deliveryDraftId: 'draft-9' }));
    expect(server.saveDraft).toHaveBeenCalled();
  });

  it('notes the draft it stored, so that a retry can continue with it', async () => {
    const server = api();
    const remember = vi.fn(() => Promise.resolve());
    await outboxDelivery(server as never, () => folders)(entry('draft'), remember);
    expect(remember).toHaveBeenCalledWith({ deliveryDraftId: 'draft-1' });
  });
});

describe('outbox of the device', () => {
  const message = (kind: 'send' | 'draft'): QueuedMessage => entry(kind).payload;

  it('keeps messages, counts the ones that wait and lists the ones the server refused', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    await outbox.keep('a', message('send'));
    await outbox.keep('b', message('draft'));
    await expect(outbox.waiting()).resolves.toBe(2);
    await expect(outbox.refused()).resolves.toEqual([]);
    await outbox.drop('a');
    expect((await outbox.list()).map((item) => item.id)).toEqual(['b']);
  });

  it('flushes through the delivery and keeps a refused message with its reason until the person retries it', async () => {
    const outbox = new MessageOutbox(new MemoryStore());
    const server = api();
    server.saveDraft.mockRejectedValueOnce(new Error('refused'));
    await outbox.keep('a', message('draft'));
    const first = await outbox.flush(server as never, () => folders);
    expect(first.failed).toHaveLength(1);
    await expect(outbox.waiting()).resolves.toBe(0);
    expect(await outbox.refused()).toHaveLength(1);
    await outbox.retry('a');
    const second = await outbox.flush(server as never, () => folders);
    expect(second.delivered).toHaveLength(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
