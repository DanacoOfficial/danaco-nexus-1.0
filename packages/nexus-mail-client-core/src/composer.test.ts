// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/composer.test.ts
// Responsibility:   Implements composer.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Identity } from '@nexus-mail/jmap-client';
import { describe, expect, it, vi } from 'vitest';
import {
  Composer,
  emptyFields,
  forwardFields,
  isBlank,
  mailtoFields,
  newFields,
  replyFields,
  toDraftInput,
  UNDO_SECONDS,
} from './composer.js';
import { ComposeError } from './errors.js';
import { createClientTranslator } from './messages.js';
import type { MessageView } from './message-view.js';

const identity = { id: 'id1', name: 'Jan', email: 'jan@x.pl', textSignature: 'Jan K.' } as Identity;
const t = createClientTranslator('pl', 'UTC');

const original: MessageView = {
  id: 'e1',
  blobId: 'b-e1',
  size: 1200,
  threadId: 't1',
  subject: 'Spotkanie',
  from: { name: 'Anna', email: 'anna@x.pl' },
  to: [
    { name: null, email: 'jan@x.pl' },
    { name: null, email: 'ola@x.pl' },
  ],
  cc: [],
  replyTo: [],
  receivedAt: '2026-10-01T08:00:00Z',
  sentAt: '2026-10-01T07:59:00Z',
  text: 'Czy jutro?',
  html: null,
  attachments: [{ blobId: 'b1', name: 'plan.pdf', type: 'application/pdf', size: 5, cid: null }],
  inline: [],
  messageId: ['<m1@x>'],
  references: ['<m0@x>'],
  keywords: {},
  mailboxIds: {},
  senderWarnings: [],
  importance: null,
  receiptRequested: false,
  encryption: 'none',
  signature: null,
  autocrypt: null,
};

describe('fields', () => {
  it('starts a new message with the signature', () => {
    expect(newFields(identity)).toMatchObject({ identityId: 'id1', text: '\n\n-- \nJan K.' });
    expect(newFields({ ...identity, textSignature: '  ' }).text).toBe('');
  });

  it('answers the sender and keeps the thread', () => {
    const reply = replyFields(original, identity, false, t);
    expect(reply).toMatchObject({
      to: 'Anna <anna@x.pl>',
      cc: '',
      subject: 'Re: Spotkanie',
      inReplyTo: ['<m1@x>'],
      references: ['<m0@x>', '<m1@x>'],
    });
    expect(reply.text).toContain('> Czy jutro?');
    expect(reply.text).toContain('Jan K.');
  });

  it('answers everyone without the own address', () => {
    const reply = replyFields(original, identity, true, t);
    expect(reply.cc).toBe('ola@x.pl');
  });

  it('forwards with the original attachments', () => {
    const forward = forwardFields(original, identity, t);
    expect(forward.subject).toBe('Fwd: Spotkanie');
    expect(forward.text).toContain('Przekazana wiadomość');
    expect(forward.text).toContain('Czy jutro?');
    expect(forward.attachments).toEqual([
      { blobId: 'b1', type: 'application/pdf', name: 'plan.pdf', size: 5 },
    ]);
  });

  it('fills the form from a mailto link', () => {
    expect(
      mailtoFields(
        'mailto:anna@x.pl?cc=b@x.pl&subject=Cze%C5%9B%C4%87&body=Tre%C5%9B%C4%87&to=c@x.pl',
        identity,
      ),
    ).toMatchObject({
      to: 'anna@x.pl, c@x.pl',
      cc: 'b@x.pl',
      subject: 'Cześć',
      text: 'Treść\n\n-- \nJan K.',
    });
    expect(mailtoFields('https://x.pl', identity)).toBeNull();
  });
});

describe('toDraftInput', () => {
  it('carries the HTML body, reply-to, importance and read receipt into the draft', () => {
    const draft = toDraftInput(
      {
        ...emptyFields('id1'),
        to: 'a@x.pl',
        text: 'tekst',
        html: '<p>tekst</p>',
        replyTo: 'biuro@x.pl',
        importance: 'high',
        readReceipt: true,
      },
      [identity],
    );
    expect(draft).toMatchObject({
      htmlBody: '<p>tekst</p>',
      replyTo: [{ email: 'biuro@x.pl' }],
      importance: 'high',
      readReceipt: true,
    });
  });

  const fields = { ...emptyFields('id1'), to: 'Anna <anna@x.pl>, ola@x.pl', subject: 'Temat', text: 'Treść' };

  it('builds a draft for valid recipients', () => {
    const draft = toDraftInput(
      {
        ...fields,
        inReplyTo: ['m'],
        references: ['r'],
        attachments: [{ blobId: 'b', type: 't', name: 'n', size: 1 }],
      },
      [identity],
    );
    expect(draft).toMatchObject({
      identity: { name: 'Jan', email: 'jan@x.pl' },
      to: [
        { name: 'Anna', email: 'anna@x.pl' },
        { name: null, email: 'ola@x.pl' },
      ],
      subject: 'Temat',
      textBody: 'Treść',
      inReplyTo: ['m'],
      references: ['r'],
    });
    expect(draft.attachments).toHaveLength(1);
  });

  it('names what has to be fixed', () => {
    expect(() => toDraftInput({ ...fields, identityId: 'none' }, [identity])).toThrow(ComposeError);
    expect(() => toDraftInput({ ...fields, to: '', cc: '', bcc: '' }, [identity])).toThrow(ComposeError);
    try {
      toDraftInput({ ...fields, to: 'zly', bcc: 'tez@' }, [identity]);
    } catch (error) {
      expect(error).toMatchObject({ reason: 'invalid-recipients', addresses: ['zly', 'tez@'] });
    }
  });

  it('lets an incomplete draft be saved, keeping the valid recipients', () => {
    expect(toDraftInput({ ...fields, to: '' }, [identity], { forDraft: true }).to).toEqual([]);
    expect(toDraftInput({ ...fields, to: 'anna@x.pl, zly' }, [identity], { forDraft: true }).to).toEqual([
      { name: null, email: 'anna@x.pl' },
    ]);
    expect(() => toDraftInput({ ...fields, identityId: 'none' }, [identity], { forDraft: true })).toThrow(
      ComposeError,
    );
  });

  it('accepts a message with only Bcc recipients', () => {
    expect(toDraftInput({ ...fields, to: '', bcc: 'ola@x.pl' }, [identity]).bcc).toHaveLength(1);
  });

  it('recognises a blank form, also with only a signature', () => {
    expect(isBlank(newFields(identity))).toBe(true);
    expect(isBlank({ ...emptyFields('id1'), text: '  ' })).toBe(true);
    expect(isBlank({ ...newFields(identity), subject: 'x' })).toBe(false);
    expect(isBlank({ ...emptyFields('id1'), text: 'tekst' })).toBe(false);
    expect(
      isBlank({ ...emptyFields('id1'), attachments: [{ blobId: 'b', type: 't', name: 'n', size: 1 }] }),
    ).toBe(false);
  });
});

describe('Composer', () => {
  const draft = toDraftInput({ ...emptyFields('id1'), to: 'anna@x.pl', bcc: 'sz@x.pl' }, [identity]);
  const api = () => ({
    saveDraft: vi.fn(() => Promise.resolve('draft-1')),
    submit: vi.fn(() => Promise.resolve('sub-1')),
    cancelSubmission: vi.fn(() => Promise.resolve(true)),
    updateEmails: vi.fn(() => Promise.resolve({})),
    destroyEmails: vi.fn(() => Promise.resolve({})),
  });
  const folders = { drafts: 'd', sent: 's' };

  it('replaces its earlier draft when saving again', async () => {
    const mail = api();
    const composer = new Composer(mail as never, folders);
    await composer.saveDraft(draft);
    mail.saveDraft.mockResolvedValueOnce('draft-2');
    await composer.saveDraft(draft);
    expect(mail.saveDraft).toHaveBeenLastCalledWith(draft, 'd', 'draft-1');
    expect(composer.savedDraft).toBe('draft-2');
  });

  it('holds a sent message for the undo window with all recipients in the envelope', async () => {
    const mail = api();
    const now = new Date('2026-10-11T10:00:00Z');
    const composer = new Composer(mail as never, folders, {}, () => now);
    const result = await composer.send(draft, 'id1');
    expect(result.releaseAt.getTime()).toBe(now.getTime() + UNDO_SECONDS * 1000);
    expect(mail.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        emailId: 'draft-1',
        sendAt: { holdForSeconds: UNDO_SECONDS, from: 'jan@x.pl', recipients: ['anna@x.pl', 'sz@x.pl'] },
      }),
    );
    expect(composer.savedDraft).toBeNull();
  });

  it('holds a sent message for the time the person chose, and not at all when the window is off', async () => {
    const mail = api();
    const now = new Date('2026-10-11T10:00:00Z');
    const long = new Composer(mail as never, folders, { undoSeconds: 30 }, () => now);
    expect(long.canUndo).toBe(true);
    await long.send(draft, 'id1');
    expect(mail.submit).toHaveBeenLastCalledWith(
      expect.objectContaining({ sendAt: expect.objectContaining({ holdForSeconds: 30 }) }),
    );
    const instant = new Composer(mail as never, folders, { undoSeconds: 0 }, () => now);
    expect(instant.canUndo).toBe(false);
    const result = await instant.send(draft, 'id1');
    expect(result.releaseAt.getTime()).toBe(now.getTime());
    const submitted = (mail.submit.mock.calls as unknown[][]).at(-1)?.[0];
    expect(submitted).not.toHaveProperty('sendAt');
  });

  it('sends at a chosen time', async () => {
    const mail = api();
    const at = new Date('2026-10-12T08:00:00Z');
    await new Composer(mail as never, folders).send(draft, 'id1', at);
    expect(mail.submit).toHaveBeenCalledWith(
      expect.objectContaining({ sendAt: expect.objectContaining({ at }) }),
    );
  });

  it('undoes a submission by moving the message back to drafts', async () => {
    const mail = api();
    const composer = new Composer(mail as never, folders);
    await composer.send(draft, 'id1');
    expect(await composer.undo('sub-1')).toBe(true);
    expect(mail.updateEmails).toHaveBeenCalledWith({
      'draft-1': { 'mailboxIds/s': null, 'mailboxIds/d': true, 'keywords/$draft': true },
    });
    expect(composer.savedDraft).toBe('draft-1');
  });

  it('does not touch the message when the server could no longer cancel', async () => {
    const mail = api();
    mail.cancelSubmission.mockResolvedValueOnce(false);
    const composer = new Composer(mail as never, folders);
    await composer.send(draft, 'id1');
    expect(await composer.undo('sub-1')).toBe(false);
    expect(mail.updateEmails).not.toHaveBeenCalled();
    expect(await composer.undo('unknown')).toBe(true);
  });

  it('discards a saved draft and adopts an existing one', async () => {
    const mail = api();
    const composer = new Composer(mail as never, folders);
    await composer.discard();
    expect(mail.destroyEmails).not.toHaveBeenCalled();
    composer.adopt('old');
    await composer.discard();
    expect(mail.destroyEmails).toHaveBeenCalledWith(['old']);
    expect(composer.savedDraft).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
