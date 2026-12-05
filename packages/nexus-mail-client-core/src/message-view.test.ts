// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/message-view.test.ts
// Responsibility:   Implements message-view.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { Email } from '@nexus-mail/jmap-client';
import { describe, expect, it } from 'vitest';
import { displayName, inlineImageSources, safeFileName, textToHtml, toMessageView } from './message-view.js';

const part = (extra: Record<string, unknown>) => ({
  partId: null,
  blobId: null,
  size: 10,
  name: null,
  type: 'application/pdf',
  charset: null,
  disposition: null,
  cid: null,
  ...extra,
});

const email = {
  id: 'e1',
  threadId: 't1',
  subject: 'Umowa',
  from: [{ name: 'Anna', email: 'anna@x.pl' }],
  to: [{ name: null, email: 'jan@x.pl' }],
  cc: null,
  replyTo: null,
  receivedAt: '2026-10-01T08:00:00Z',
  sentAt: null,
  preview: 'podgląd',
  keywords: { $seen: true },
  mailboxIds: { i: true },
  messageId: ['m1'],
  references: null,
  bodyValues: { p1: { value: 'tekst' }, p2: { value: '<b>html</b>' } },
  textBody: [part({ partId: 'p1', type: 'text/plain' })],
  htmlBody: [part({ partId: 'p2', type: 'text/html' })],
  attachments: [
    part({ blobId: 'b1', name: 'umowa.pdf' }),
    part({ blobId: 'b2', name: 'logo.png', type: 'image/png', cid: '<logo@x>', disposition: 'inline' }),
    part({ blobId: null, name: 'bez-blobu' }),
  ],
} as unknown as Email;

describe('toMessageView', () => {
  it('splits bodies, attachments and inline parts', () => {
    const view = toMessageView(email);
    expect(view).toMatchObject({
      id: 'e1',
      text: 'tekst',
      html: '<b>html</b>',
      from: { email: 'anna@x.pl' },
      cc: [],
      replyTo: [],
      messageId: ['m1'],
      references: [],
    });
    expect(view.attachments.map((item) => item.name)).toEqual(['umowa.pdf']);
    expect(view.inline).toEqual([
      { blobId: 'b2', name: 'logo.png', type: 'image/png', size: 10, cid: 'logo@x' },
    ]);
  });

  it('falls back to the preview and to no HTML', () => {
    const view = toMessageView({ ...email, textBody: [], htmlBody: [], from: null, attachments: [] });
    expect(view).toMatchObject({ text: 'podgląd', html: null, from: null });
  });

  it('names unnamed attachments', () => {
    const view = toMessageView({ ...email, attachments: [part({ blobId: 'b' })] } as Email);
    expect(view.attachments[0]?.name).toBe('attachment');
  });
});

describe('inlineImageSources', () => {
  const view = toMessageView(email);

  it('downloads only images the HTML refers to', async () => {
    const asked: string[] = [];
    const sources = await inlineImageSources(view, '<img src="cid:LOGO@x">', (attachment) => {
      asked.push(attachment.blobId);
      return Promise.resolve(Uint8Array.from([1, 2, 3]));
    });
    expect(asked).toEqual(['b2']);
    expect(sources.get('logo@x')).toBe('data:image/png;base64,AQID');
    expect(
      (await inlineImageSources(view, '<p>bez obrazów</p>', () => Promise.reject(new Error('no')))).size,
    ).toBe(0);
  });

  it('respects the size limit and takes each image once', async () => {
    const big = {
      ...view,
      inline: [
        { ...view.inline[0]!, size: 100 },
        { ...view.inline[0]!, size: 1 },
      ],
    };
    const sources = await inlineImageSources(
      big,
      'cid:logo@x',
      () => Promise.resolve(Uint8Array.from([1])),
      50,
    );
    expect(sources.size).toBe(1);
    const skipped = await inlineImageSources(
      { ...view, inline: [{ ...view.inline[0]!, size: 100 }], attachments: [] },
      'cid:logo@x',
      () => Promise.resolve(Uint8Array.from([1])),
      50,
    );
    expect(skipped.size).toBe(0);
  });
});

describe('helpers', () => {
  it('shows the name, else the address', () => {
    expect(displayName({ name: 'Anna', email: 'a@x.pl' })).toBe('Anna');
    expect(displayName({ name: null, email: 'a@x.pl' })).toBe('a@x.pl');
    expect(displayName(null)).toBe('');
  });

  it('escapes text and links bare URLs', () => {
    expect(textToHtml('a <b> https://x.pl/a?b=1')).toBe(
      '<div style="white-space:pre-wrap">a &#60;b&#62; <a href="https://x.pl/a?b=1">https://x.pl/a?b=1</a></div>',
    );
  });

  it('makes file names safe', () => {
    expect(safeFileName('../a/b:c.pdf')).toBe('_a_b_c.pdf');
    expect(safeFileName('a\u0001b\u001fc.txt')).toBe('a_b_c.txt');
    expect(safeFileName('...')).toBe('attachment');
    expect(safeFileName('x'.repeat(200))).toHaveLength(120);
  });
});

describe('what the readers show about the sender and the request of the message', () => {
  const header = (extra: Record<string, unknown>) => ({ ...email, ...extra }) as unknown as Email;

  it('warns when the receiving server failed DMARC or the reply address is foreign', () => {
    const view = toMessageView(
      header({
        'header:Authentication-Results:asText:all': ['mx.nexus; dmarc=fail; spf=fail; dkim=none'],
        replyTo: [{ name: null, email: 'oszust@inna.example' }],
      }),
    );
    expect(view.senderWarnings).toEqual(['dmarc-fail', 'reply-to-mismatch']);
    expect(toMessageView(email).senderWarnings).toEqual([]);
  });

  it('reads importance and the read receipt request once', () => {
    expect(toMessageView(header({ 'header:Importance:asText': 'High' })).importance).toBe('high');
    expect(toMessageView(header({ 'header:X-Priority:asText': '5 (Lowest)' })).importance).toBe('low');
    expect(toMessageView(email).importance).toBeNull();
    const asked = header({ 'header:Disposition-Notification-To:asText': 'anna@x.pl' });
    expect(toMessageView(asked).receiptRequested).toBe(true);
    expect(toMessageView({ ...asked, keywords: { $seen: true, $mdnsent: true } } as Email).receiptRequested).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
