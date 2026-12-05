// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/compose-seed.test.ts
// Responsibility:   Implements compose-seed.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import type { Email } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { seedCompose, type SeedLabels, toAttachment } from './compose-seed';
import { email } from '../components/test-support/fixtures';

const labels: SeedLabels = {
  attribution: (sender, date) => `${date}, ${sender}:`,
  forwardHeader: (fields) => `From: ${fields.from}\nSubject: ${fields.subject}`,
};
const url = (image: { blobId: string }) => `/blob/${image.blobId}`;
const seed = (input: Parameters<typeof seedCompose>[0]) => seedCompose(input, labels, url, window);

function withHtml(html: string, extra: Partial<Email> = {}): Email {
  return {
    ...email,
    htmlBody: [
      {
        partId: 'h',
        type: 'text/html',
        blobId: null,
        size: 1,
        name: null,
        charset: null,
        disposition: null,
        cid: null,
      },
    ],
    bodyValues: { h: { value: html } },
    ...extra,
  } as unknown as Email;
}

describe('starting a message', () => {
  it('is empty for a new message, with the signature after the first paragraph', () => {
    const result = seed({});
    expect(result.fields).toMatchObject({ to: '', subject: '', text: '' });
    expect(result.html).toBe('<p></p>');
    expect(result.signatureAt).toBe(7);
  });

  it('replies to the sender, quoting the HTML of the original without remote pictures', () => {
    const original = withHtml('<p>Treść</p><img src="https://x.example/p.png"><script>x()</script>');
    const reply = seed({ replyTo: original, all: true, own: ['jan@example.com'] });
    expect(reply.fields).toMatchObject({
      to: 'Anna <anna@example.com>',
      cc: 'ola@example.com',
      subject: 'Re: Plan',
      inReplyTo: ['<m1@x>'],
    });
    expect(reply.fields.text).toContain('> podgląd');
    expect(reply.html).toContain('<blockquote><p>Treść</p>');
    expect(reply.html).not.toMatch(/x\.example|script/);
    expect(reply.html.slice(0, reply.signatureAt)).toBe('<p></p>');
    expect(seed({ replyTo: email }).fields.cc).toBe('');
    expect(seed({ replyTo: email }).html).toContain('<p>Cześć</p>');
  });

  it('keeps the words of a reply proposed by the assistant above the quote', () => {
    const reply = seed({
      replyTo: email,
      draft: { to: ['ola@example.com'], subject: 'x', text: 'Dziękuję.' },
    });
    expect(reply.fields.to).toBe('ola@example.com');
    expect(reply.fields.text.startsWith('Dziękuję.')).toBe(true);
    expect(reply.html.startsWith('<p>Dziękuję.</p>')).toBe(true);
    expect(reply.signatureAt).toBe('<p>Dziękuję.</p>'.length);
    const alone = seed({ draft: { to: ['ola@example.com'], subject: 'Temat', text: 'Dzień dobry' } });
    expect(alone.fields).toMatchObject({ to: 'ola@example.com', subject: 'Temat', text: 'Dzień dobry' });
    expect(alone.html).toBe('<p>Dzień dobry</p>');
  });

  it('forwards with a header, the original and its attachments but not its pictures', () => {
    const original = withHtml('<p>Treść</p>', {
      attachments: [
        ...email.attachments,
        {
          partId: '3',
          blobId: 'bi',
          size: 3,
          name: 'a.png',
          type: 'image/png',
          charset: null,
          disposition: 'inline',
          cid: 'c1',
        },
        {
          partId: '4',
          blobId: null,
          size: 3,
          name: 'x',
          type: 'text/plain',
          charset: null,
          disposition: null,
          cid: null,
        },
      ],
    });
    const forward = seed({ forward: original });
    expect(forward.fields.subject).toBe('Fwd: Plan');
    expect(forward.fields.attachments).toEqual([
      { blobId: 'a1', type: 'application/pdf', name: 'plik.pdf', size: 20480 },
    ]);
    expect(forward.html).toContain('From: Anna &#60;anna@example.com&#62;');
    expect(forward.html).toContain('<p>Treść</p>');
    expect(forward.fields.text).toContain('From: Anna <anna@example.com>');
  });

  it('opens a draft with its recipients, options, attachments and pictures shown from their address', () => {
    const draft = withHtml('<p>Obraz <img src="cid:c1@x"></p>', {
      to: [{ name: 'Anna', email: 'anna@example.com' }],
      cc: [{ name: null, email: 'ola@example.com' }],
      bcc: [{ name: null, email: 'ukryty@example.com' }],
      replyTo: [{ name: null, email: 'biuro@example.com' }],
      inReplyTo: ['<r@x>'],
      references: ['<r@x>'],
      subject: 'Szkic',
      'header:Importance:asText': 'low',
      'header:Disposition-Notification-To:asText': 'jan@example.com',
      attachments: [
        ...email.attachments,
        {
          partId: '3',
          blobId: 'bi',
          size: 3,
          name: 'a.png',
          type: 'image/png',
          charset: null,
          disposition: 'inline',
          cid: '<c1@x>',
        },
      ],
    } as Partial<Email>);
    const result = seed({ edit: draft });
    expect(result.fields).toMatchObject({
      to: 'Anna <anna@example.com>',
      cc: 'ola@example.com',
      bcc: 'ukryty@example.com',
      replyTo: 'biuro@example.com',
      subject: 'Szkic',
      inReplyTo: ['<r@x>'],
      importance: 'low',
      readReceipt: true,
    });
    expect(result.fields.attachments).toEqual([
      { blobId: 'a1', type: 'application/pdf', name: 'plik.pdf', size: 20480 },
    ]);
    expect(result.inline).toEqual([{ blobId: 'bi', type: 'image/png', name: 'a.png', size: 3, cid: 'c1@x' }]);
    expect(result.html).toBe('<p>Obraz <img src="/blob/bi"></p>');
    expect(result.signatureAt).toBe(result.html.length);
  });

  it('opens a plain-text draft and ignores an importance it does not know', () => {
    const draft = {
      ...email,
      'header:Importance:asText': 'urgent',
      to: null,
      cc: null,
      bcc: null,
    } as unknown as Email;
    const result = seed({ edit: draft });
    expect(result.html).toBe('<p>Cześć</p>');
    expect(result.fields).not.toHaveProperty('importance');
    expect(result.fields.to).toBe('');
  });

  it('starts a phishing report with the message attached as a file', () => {
    const report = seed({ report: { message: email, to: 'abuse@example.com', subject: 'Zgłoszenie' } });
    expect(report.fields).toMatchObject({ to: 'abuse@example.com', subject: 'Zgłoszenie' });
    expect(report.fields.attachments).toEqual([
      { blobId: 'b1', type: 'message/rfc822', name: 'report.eml', size: 10 },
    ]);
  });
});

describe('attachment parts', () => {
  it('names a part without a name and skips one without a stored file', () => {
    const part = { blobId: 'x', type: 'text/plain', name: null, size: 2 } as Email['attachments'][number];
    expect(toAttachment(part)).toEqual({ blobId: 'x', type: 'text/plain', name: 'attachment', size: 2 });
    expect(toAttachment({ ...part, blobId: null })).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
