// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/composer-bytes.test.ts
// Responsibility:   Implements composer-bytes.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Identity } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import { Composer, emptyFields, forwardFields, replyFields, toDraftInput } from './composer.js';
import { createClientTranslator } from './index.js';
import type { MessageView } from './message-view.js';

const translator = createClientTranslator('pl', 'UTC');
const identity = { id: 'i1', name: 'Jan', email: 'jan@example.pl', textSignature: '' } as Identity;
const folders = { drafts: 'd', sent: 's' };
const bytes = new Uint8Array([1, 2, 3]);
const envelope = { identityId: 'i1', from: 'jan@example.pl', recipients: ['anna@example.pl'] };
const NOW = new Date('2026-12-01T08:00:00Z');

function api(withImport = true) {
  return {
    saveDraft: vi.fn((..._args: unknown[]) => Promise.resolve('d1')),
    importDraft: withImport ? vi.fn((..._args: unknown[]) => Promise.resolve('raw-1')) : undefined,
    submit: vi.fn((..._args: unknown[]) => Promise.resolve('sub-1')),
    cancelSubmission: vi.fn(),
    updateEmails: vi.fn(),
    destroyEmails: vi.fn(),
  };
}

describe('messages built as bytes', () => {
  it('cannot be stored through a connection that has no import', async () => {
    await expect(new Composer(api(false) as never, folders).saveRawDraft(bytes)).rejects.toThrow('cannot store a message built as bytes');
  });

  it('are held for the undo window with the envelope', async () => {
    const server = api();
    const composer = new Composer(server as never, folders, { undoSeconds: 20 }, () => NOW);
    const result = await composer.sendRaw(bytes, envelope);
    expect(result.releaseAt).toEqual(new Date(NOW.getTime() + 20_000));
    expect(server.submit).toHaveBeenCalledWith(
      expect.objectContaining({ emailId: 'raw-1', sendAt: { holdForSeconds: 20, from: 'jan@example.pl', recipients: envelope.recipients } }),
    );
  });

  it('are released at the chosen time, or at once when the undo window is off', async () => {
    const server = api();
    const at = new Date('2026-12-05T10:00:00Z');
    const composer = new Composer(server as never, folders, { undoSeconds: 20 }, () => NOW);
    await composer.sendRaw(bytes, { ...envelope, sendAt: at });
    expect(server.submit).toHaveBeenLastCalledWith(expect.objectContaining({ sendAt: { at, from: 'jan@example.pl', recipients: envelope.recipients } }));
    const immediate = new Composer(server as never, folders, { undoSeconds: 0 }, () => NOW);
    await immediate.sendRaw(bytes, envelope);
    expect(server.submit).toHaveBeenLastCalledWith(expect.objectContaining({ envelope: { from: 'jan@example.pl', recipients: envelope.recipients } }));
    expect(immediate.canUndo).toBe(false);
  });
});

describe('fields of an answer', () => {
  const original = (over: Partial<MessageView> = {}) =>
    ({
      from: { name: 'Anna', email: 'anna@example.pl' },
      replyTo: [],
      to: [{ name: null, email: 'jan@example.pl' }],
      cc: [],
      subject: 'Plan',
      messageId: '<m1@example.pl>',
      references: [],
      sentAt: '2026-10-01T08:00:00Z',
      receivedAt: '2026-10-01T08:01:00Z',
      text: 'Treść',
      attachments: [],
      ...over,
    }) as unknown as MessageView;

  it('answers to the reply address when the message has one', () => {
    const fields = replyFields(original({ replyTo: [{ name: null, email: 'ola@example.pl' }] }), identity, false, translator);
    expect(fields.to).toBe('ola@example.pl');
    expect(fields.subject).toBe('Re: Plan');
  });

  it('answers a message that names no sender, and forwards one', () => {
    const noSender = original({ from: null });
    expect(replyFields(noSender, identity, true, translator).subject).toBe('Re: Plan');
    expect(forwardFields(noSender, identity, translator).subject).toBe('Fwd: Plan');
  });
});

describe('draft with pictures', () => {
  it('carries the pictures of the message', () => {
    const fields = {
      ...emptyFields('i1'),
      to: 'anna@example.pl',
      inlineImages: [{ blobId: 'b1', type: 'image/png', name: 'a.png', size: 1, cid: 'c1' }],
    };
    expect(toDraftInput(fields, [identity]).inlineImages).toHaveLength(1);
    expect(toDraftInput({ ...fields, inlineImages: [] }, [identity])).not.toHaveProperty('inlineImages');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
