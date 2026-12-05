// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/composer.test.ts
// Responsibility:   Implements composer.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Identity } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { checkCompose, Composer, UNDO_SECONDS } from './composer';

const identities: Identity[] = [
  {
    id: 'i1',
    name: 'Jan',
    email: 'jan@example.com',
    replyTo: null,
    bcc: null,
    textSignature: '',
    htmlSignature: '',
    mayDelete: false,
  },
];

const fields = {
  identityId: 'i1',
  to: 'Anna <anna@example.com>',
  cc: '',
  bcc: 'ukryty@example.com',
  subject: 'Plan',
  text: 'Treść',
};

describe('compose form', () => {
  it('turns valid fields into a draft', () => {
    const check = checkCompose(
      {
        ...fields,
        html: '<p>Treść</p>',
        inReplyTo: ['<m@x>'],
        references: ['<m@x>'],
        attachments: [{ blobId: 'b', type: 'text/plain', name: 'a.txt', size: 1 }],
      },
      identities,
    );
    expect(check.problem).toBeNull();
    expect(check.draft).toMatchObject({
      identity: { email: 'jan@example.com' },
      to: [{ name: 'Anna', email: 'anna@example.com' }],
      bcc: [{ email: 'ukryty@example.com' }],
      htmlBody: '<p>Treść</p>',
      inReplyTo: ['<m@x>'],
    });
    expect(checkCompose(fields, identities).draft).not.toHaveProperty('htmlBody');
  });

  it('reports missing identity, invalid and missing recipients', () => {
    expect(checkCompose({ ...fields, identityId: 'x' }, identities).problem).toBe('no-identity');
    expect(checkCompose({ ...fields, to: 'anna', bcc: '' }, identities)).toMatchObject({
      problem: 'invalid-recipients',
      invalid: ['anna'],
    });
    expect(checkCompose({ ...fields, to: '', bcc: '' }, identities).problem).toBe('no-recipients');
  });
});

describe('composer', () => {
  function api() {
    const calls: { name: string; args: unknown[] }[] = [];
    let drafts = 0;
    let cancel = true;
    return {
      calls,
      refuseCancel: () => {
        cancel = false;
      },
      api: {
        saveDraft: (...args: unknown[]) => {
          calls.push({ name: 'saveDraft', args });
          drafts += 1;
          return Promise.resolve(`d${drafts}`);
        },
        submit: (...args: unknown[]) => {
          calls.push({ name: 'submit', args });
          return Promise.resolve('s1');
        },
        cancelSubmission: (...args: unknown[]) => {
          calls.push({ name: 'cancelSubmission', args });
          return Promise.resolve(cancel);
        },
        updateEmails: (...args: unknown[]) => {
          calls.push({ name: 'updateEmails', args });
          return Promise.resolve({} as never);
        },
        destroyEmails: (...args: unknown[]) => {
          calls.push({ name: 'destroyEmails', args });
          return Promise.resolve({} as never);
        },
      },
    };
  }

  const now = new Date('2026-09-30T12:00:00Z');
  const draft = checkCompose(fields, identities).draft!;

  it('replaces the previous draft on every save', async () => {
    const fake = api();
    const composer = new Composer(fake.api, { drafts: 'drafts', sent: 'sent' }, {}, () => now);
    await composer.saveDraft(draft);
    await composer.saveDraft(draft);
    expect(fake.calls[1]?.args[2]).toBe('d1');
    expect(composer.savedDraft).toBe('d2');
  });

  it('holds the message for the undo window, cancels it and returns it to drafts', async () => {
    const fake = api();
    const composer = new Composer(fake.api, { drafts: 'drafts', sent: 'sent' }, {}, () => now);
    const { submissionId, releaseAt } = await composer.send(draft, 'i1');
    expect(releaseAt.getTime() - now.getTime()).toBe(UNDO_SECONDS * 1000);
    expect(fake.calls.find((call) => call.name === 'submit')?.args[0]).toMatchObject({
      emailId: 'd1',
      sendAt: {
        holdForSeconds: UNDO_SECONDS,
        from: 'jan@example.com',
        recipients: ['anna@example.com', 'ukryty@example.com'],
      },
    });
    expect(composer.savedDraft).toBeNull();
    expect(await composer.undo(submissionId)).toBe(true);
    expect(fake.calls.at(-1)).toMatchObject({
      name: 'updateEmails',
      args: [{ d1: { 'mailboxIds/sent': null, 'mailboxIds/drafts': true, 'keywords/$draft': true } }],
    });
    expect(composer.savedDraft).toBe('d1');
    expect(await composer.undo('unknown')).toBe(true);
  });

  it('schedules sending for a chosen time and reports a failed undo', async () => {
    const fake = api();
    const composer = new Composer(fake.api, { drafts: 'drafts', sent: 'sent' });
    const later = new Date('2026-10-01T07:00:00Z');
    const { releaseAt } = await composer.send(
      { ...draft, cc: undefined, bcc: undefined } as never,
      'i1',
      later,
    );
    expect(releaseAt).toBe(later);
    expect(fake.calls.find((call) => call.name === 'submit')?.args[0]).toMatchObject({
      sendAt: { at: later },
    });
    fake.refuseCancel();
    expect(await composer.undo('s1')).toBe(false);
  });

  it('uses the configured undo window and sends at once when it is zero', async () => {
    const fake = api();
    const long = new Composer(fake.api, { drafts: 'drafts', sent: 'sent' }, { undoSeconds: 30 }, () => now);
    const { releaseAt } = await long.send(draft, 'i1');
    expect(releaseAt.getTime() - now.getTime()).toBe(30_000);
    expect(long.canUndo).toBe(true);

    const instant = new Composer(fake.api, { drafts: 'drafts', sent: 'sent' }, { undoSeconds: 0 }, () => now);
    await instant.send(draft, 'i1');
    const submits = fake.calls.filter((call) => call.name === 'submit');
    expect(submits[1]?.args[0]).not.toHaveProperty('sendAt');
    expect(instant.canUndo).toBe(false);
  });

  it('continues an opened draft and deletes it on discard', async () => {
    const fake = api();
    const composer = new Composer(fake.api, { drafts: 'drafts', sent: 'sent' }, { draftId: 'old' });
    expect(composer.savedDraft).toBe('old');
    await composer.saveDraft(draft);
    expect(fake.calls[0]?.args[2]).toBe('old');
    await composer.discard();
    expect(fake.calls.at(-1)).toMatchObject({ name: 'destroyEmails', args: [['d1']] });
    expect(composer.savedDraft).toBeNull();
    await composer.discard();
    expect(fake.calls.filter((call) => call.name === 'destroyEmails')).toHaveLength(1);
  });
});

describe('compose options', () => {
  it('passes reply-to, importance, read receipt and inline pictures to the draft', () => {
    const check = checkCompose(
      {
        ...fields,
        replyTo: 'Biuro <biuro@example.com>',
        importance: 'high',
        readReceipt: true,
        inlineImages: [{ blobId: 'b2', type: 'image/png', name: 'a.png', size: 3, cid: 'c1@x' }],
      },
      identities,
    );
    expect(check.draft).toMatchObject({
      replyTo: [{ name: 'Biuro', email: 'biuro@example.com' }],
      importance: 'high',
      readReceipt: true,
      inlineImages: [{ cid: 'c1@x' }],
    });
  });

  it('refuses an invalid reply-to address', () => {
    expect(checkCompose({ ...fields, replyTo: 'nie-adres' }, identities)).toMatchObject({
      problem: 'invalid-recipients',
      invalid: ['nie-adres'],
    });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
