// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/compose-seed-edges.test.ts
// Responsibility:   Implements compose-seed-edges.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { seedCompose } from './compose-seed';
import { email } from './test-support/fake-mail';

const labels = {
  attribution: (sender: string, date: string) => `${date}, ${sender}:`,
  forwardHeader: (fields: { from: string; to: string; date: string; subject: string }) =>
    `Przekazana\nOd: ${fields.from}\nDo: ${fields.to}\nTemat: ${fields.subject}`,
};

const seed = (value: Parameters<typeof seedCompose>[0]) => seedCompose(value, labels, (image) => `/pictures/${image.blobId}`, window);

describe('opened draft', () => {
  it('keeps the addresses, the subject, the answered message and the importance of the draft', () => {
    const draft = email('d1', 'drafts', {
      to: [{ name: 'Anna', email: 'anna@example.com' }],
      cc: [{ name: null, email: 'ola@example.com' }],
      bcc: [{ name: null, email: 'ewa@example.com' }],
      replyTo: [{ name: null, email: 'inny@example.com' }],
      subject: 'Plan',
      inReplyTo: ['<a@example.com>'],
      references: ['<a@example.com>'],
      'header:Importance:asText': 'High',
      'header:Disposition-Notification-To:asText': 'jan@example.com',
    } as never);
    const result = seed({ edit: draft });
    expect(result.fields).toMatchObject({
      to: 'Anna <anna@example.com>',
      cc: 'ola@example.com',
      bcc: 'ewa@example.com',
      replyTo: 'inny@example.com',
      subject: 'Plan',
      inReplyTo: ['<a@example.com>'],
      references: ['<a@example.com>'],
      importance: 'high',
      readReceipt: true,
    });
  });

  it('reads a draft that has no addresses, no subject and no headers', () => {
    const draft = email('d1', 'drafts', { to: null, cc: null, bcc: null, subject: null } as never);
    const result = seed({ edit: draft });
    expect(result.fields).toMatchObject({ to: '', cc: '', bcc: '', subject: '' });
    expect(result.fields).not.toHaveProperty('importance');
    expect(result.fields).not.toHaveProperty('readReceipt');
    expect(result.fields).not.toHaveProperty('replyTo');
    expect(result.fields).not.toHaveProperty('inReplyTo');
  });

  it('ignores an importance that is neither high nor low', () => {
    const draft = email('d1', 'drafts', { 'header:Importance:asText': 'normal' } as never);
    expect(seed({ edit: draft }).fields).not.toHaveProperty('importance');
    const low = email('d2', 'drafts', { 'header:Importance:asText': ' LOW ' } as never);
    expect(seed({ edit: low }).fields).toMatchObject({ importance: 'low' });
  });
});

describe('reply and forward of a message without a sender or addresses', () => {
  it('replies to a message that names no sender', () => {
    const original = email('m1', 'inbox', { from: null, sentAt: null } as never);
    const result = seed({ replyTo: original, own: ['jan@example.com'] });
    expect(result.fields.subject).toBe('Re: Temat m1');
    expect(result.html).toContain('<blockquote');
  });

  it('puts the draft of the assistant before the quoted message, and replies to the addresses the draft names', () => {
    const original = email('m1', 'inbox');
    const result = seed({ replyTo: original, own: [], draft: { to: ['a@example.com', 'b@example.com'], subject: 'x', text: 'Dzięki.' } });
    expect(result.fields.to).toBe('a@example.com, b@example.com');
    expect(result.fields.text.startsWith('Dzięki.')).toBe(true);
    expect(result.html.startsWith('<p>Dzięki.</p>')).toBe(true);
  });

  it('forwards a message that has no addresses or subject', () => {
    const original = email('m1', 'inbox', { from: null, to: null, subject: null, sentAt: '2026-10-01T08:00:00Z' } as never);
    const result = seed({ forward: original });
    expect(result.fields.subject).toBe('Fwd: ');
    expect(result.html).toContain('Przekazana');
    expect(result.signatureAt).toBe('<p></p>'.length);
  });
});

describe('a new message', () => {
  it('starts with a draft of the assistant that has no message to answer', () => {
    const result = seed({ draft: { to: ['a@example.com'], subject: 'Temat', text: 'Treść' } });
    expect(result.fields).toMatchObject({ to: 'a@example.com', subject: 'Temat', text: 'Treść' });
  });

  it('starts empty', () => {
    const result = seed({});
    expect(result.fields).toMatchObject({ to: '', subject: '', text: '' });
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
